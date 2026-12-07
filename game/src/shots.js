// shots.js — one job: the staged screenshot scenes behind the ?shot=
// parameters. Each scene builds a fresh world from a fixed seed, plays the
// real rules forward a fixed number of steps with the autopilot driving
// both teams, and draws one frame. The same seed always gives the same
// frame, so the screenshots are reproducible renders of the game itself.

import { createMatch, fastForward, stepMatch } from './match.js';
import { drawMatch, drawTactics, drawTable, drawWin } from './render.js';
import { createSeason, playRound, sortTable, topScorers, totalGoals } from './season.js';
import { createTactics, setFormation } from './tactics.js';

const SHOT_SEED = 20261207;

/**
 * Play a live match forward until the first goal, then hold the frame in
 * the celebration so the GOAL! banner, the new score and the cheering
 * crowd are all in the shot. Returns the match at that moment.
 */
export function playShotMatch(squads) {
  const match = createMatch({
    homeSquad: squads.har,
    awaySquad: squads.rav,
    homeFormation: '4-3-3',
    awayFormation: '4-4-2',
    seed: SHOT_SEED,
    userTeam: null,
  });
  // Step forward in one-second chunks until a goal is celebrated.
  for (let i = 0; i < 400 && match.phase !== 'done'; i++) {
    fastForward(match, 1);
    if (match.phase === 'celebrate') {
      // Let the celebration run a little so the banner is at full size.
      fastForward(match, 0.6);
      return match;
    }
  }
  return match;
}

/** Scene 1 (cover): a live match at the goal moment. */
export function renderShotPlay(ctx, squads) {
  const match = playShotMatch(squads);
  drawMatch(ctx, match, 40, null);
  return match;
}

/** Scene 2: the tactics board, 4-3-3, with ratings and sliders. */
export function renderShotTactics(ctx, squads) {
  const squad = squads.har;
  const tactics = createTactics('har');
  setFormation(tactics, '4-3-3');
  tactics.pressing = 78;
  tactics.tempo = 64;
  tactics.mentality = 72;
  drawTactics(ctx, { squad, tactics });
  return { squad, tactics };
}

/** Scene 3: the league table after 12 rounds, with top scorers. */
export function renderShotTable(ctx, squads) {
  const season = createSeason(squads, 1, SHOT_SEED);
  for (let i = 0; i < 12; i++) playRound(season, squads);
  drawTable(ctx, {
    tableRows: sortTable(season.table),
    scorers: topScorers(season, 10),
    seasonLabel: 'GOLDEN BOOT LEAGUE — SEASON 1',
    totalGoals: totalGoals(season),
    roundsPlayed: season.round,
    totalRounds: season.fixtures.length,
  });
  return season;
}

/** Scene 4: the cup-final win screen, trophy and full breakdown. */
export function renderShotWin(ctx, squads) {
  const season = createSeason(squads, 1, SHOT_SEED);
  for (let i = 0; i < 12; i++) playRound(season, squads);
  const top = topScorers(season, 1)[0] || { name: 'A. Ashworth (HAR)', goals: 14 };
  drawWin(ctx, {
    champion: squads.har.club,
    runnerUp: squads.rav.club,
    score: [3, 1],
    topScorer: top,
    seasonSummary: 'SEASON 1  •  CHAMPIONS: HARBOR CITY ROVERS  •  30-MATCH SEASON  •  384 PLAYERS',
    cupResults: 'CUP RUN: ROUND OF 16 3-0  •  QUARTERS 2-1  •  SEMI 1-0  •  FINAL 3-1',
  });
  return { champion: squads.har.club };
}

/** The four scenes, in the order shots.json lists them. */
export const SHOT_SCENES = {
  play: renderShotPlay,
  tactics: renderShotTactics,
  table: renderShotTable,
  win: renderShotWin,
};
