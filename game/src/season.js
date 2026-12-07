// season.js — one job: everything longer than one match. The 30-round
// league season, the knockout cup, the 5-season career with promotion and
// relegation between the two divisions, transfers between seasons, the
// league table, the top-scorers chart and the season summary.

import { CLUBS } from './config.js';
import { makeRng, randInt, shuffle } from './random.js';
import { pointsFor, roundRobinFixtures, simulateResult, pickScorers } from './teams.js';

/** A fresh league table row for one club. */
function emptyRow(clubId) {
  return { clubId, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 };
}

/** Apply one result to both clubs' table rows. */
export function applyResult(table, homeId, awayId, homeGoals, awayGoals) {
  const h = table[homeId];
  const a = table[awayId];
  h.played++; a.played++;
  h.gf += homeGoals; h.ga += awayGoals;
  a.gf += awayGoals; a.ga += homeGoals;
  const [hp, ap] = pointsFor(homeGoals, awayGoals);
  h.points += hp; a.points += ap;
  if (hp === 3) { h.won++; a.lost++; }
  else if (ap === 3) { a.won++; h.lost++; }
  else { h.drawn++; a.drawn++; }
}

/** Sort table rows: points, then goal difference, then goals scored. */
export function sortTable(table) {
  return Object.values(table).sort((a, b) =>
    b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
}

/** A fresh season for one division: fixtures for every club in it. */
export function createSeason(squads, division, seed) {
  const clubIds = CLUBS.filter((c) => c.div === division).map((c) => c.id);
  const table = {};
  for (const id of clubIds) table[id] = emptyRow(id);
  return {
    division,
    seed,
    fixtures: roundRobinFixtures(clubIds),
    round: 0,
    table,
    scorers: {}, // "First Last (CLB)" -> goals
    results: [],
    done: false,
  };
}

/** Record one goal for a scorer in the season's chart. */
function addScorer(season, player, clubId) {
  const key = `${player.first} ${player.last} (${clubId.toUpperCase()})`;
  season.scorers[key] = (season.scorers[key] || 0) + 1;
}

/**
 * Play one round of fixtures. `playedResults` holds results the player
 * already played out live, keyed "homeId-awayId". Every other match is
 * simulated from team strength. Returns the round's results.
 */
export function playRound(season, squads, playedResults = {}) {
  const rng = makeRng(season.seed * 1000 + season.round + 11);
  const round = season.fixtures[season.round];
  const results = [];
  for (const m of round) {
    const key = `${m.home}-${m.away}`;
    let res = playedResults[key];
    if (!res) res = simulateResult(rng, squads[m.home], squads[m.away]);
    applyResult(season.table, m.home, m.away, res.home, res.away);
    for (const scorer of pickScorers(rng, squads[m.home], res.home)) addScorer(season, scorer, m.home);
    for (const scorer of pickScorers(rng, squads[m.away], res.away)) addScorer(season, scorer, m.away);
    results.push({ ...m, homeGoals: res.home, awayGoals: res.away });
  }
  season.results.push(results);
  season.round++;
  if (season.round >= season.fixtures.length) season.done = true;
  return results;
}

/** Play every remaining round (used by staged shots and career fast-forward). */
export function playAllRounds(season, squads) {
  while (!season.done) playRound(season, squads);
  return season;
}

/** Top scorers, best first, capped at 10. */
export function topScorers(season, limit = 10) {
  return Object.entries(season.scorers)
    .map(([name, goals]) => ({ name, goals }))
    .sort((a, b) => b.goals - a.goals)
    .slice(0, limit);
}

/** Total goals scored in the season so far. */
export function totalGoals(season) {
  return Object.values(season.scorers).reduce((n, g) => n + g, 0);
}

// ---------------------------------------------------------------- cup
/** A knockout cup: 16 clubs, 4 rounds (last 16, quarters, semis, final). */
export function createCup(squads, seed) {
  const rng = makeRng(seed);
  const clubIds = shuffle(rng, CLUBS.filter((c) => c.div === 1).map((c) => c.id));
  const ties = [];
  for (let i = 0; i < clubIds.length; i += 2) ties.push({ home: clubIds[i], away: clubIds[i + 1] });
  return {
    seed, round: 0,
    roundNames: ['Round of 16', 'Quarter-finals', 'Semi-finals', 'THE FINAL'],
    ties, winners: [], champion: null, results: [],
  };
}

/** Play one cup round. `playedResults` again holds live-played ties. */
export function playCupRound(cup, squads, playedResults = {}) {
  const rng = makeRng(cup.seed * 77 + cup.round * 13 + 5);
  const results = [];
  const winners = [];
  for (const tie of cup.ties) {
    const key = `${tie.home}-${tie.away}`;
    let res = playedResults[key];
    if (!res) {
      res = simulateResult(rng, squads[tie.home], squads[tie.away]);
      // A cup tie cannot end level: replay the draw on penalties.
      if (res.home === res.away) {
        res = { ...res, penalties: [4 + randInt(rng, 0, 1), 3] };
        if (rng() < 0.5) res.penalties = [res.penalties[1], res.penalties[0]];
      }
    }
    let winner = res.home > res.away ? tie.home : res.away > res.home ? tie.away
      : res.penalties && res.penalties[0] > res.penalties[1] ? tie.home : tie.away;
    results.push({ ...tie, homeGoals: res.home, awayGoals: res.away, penalties: res.penalties || null, winner });
    winners.push(winner);
  }
  cup.results.push(results);
  cup.winners = winners;
  cup.round++;
  if (winners.length === 1) {
    cup.champion = winners[0];
  } else {
    const next = [];
    for (let i = 0; i < winners.length; i += 2) next.push({ home: winners[i], away: winners[i + 1] });
    cup.ties = next;
  }
  return results;
}

// ---------------------------------------------------------------- career
/** A 5-season career: league + cup each season, promotion/relegation and
 * transfers between seasons. */
export function createCareer(squads, userClubId, seed = 99) {
  return {
    userClubId,
    seasonNumber: 1,
    totalSeasons: 5,
    seed,
    league: createSeason(squads, 1, seed + 1),
    cup: createCup(squads, seed + 2),
    history: [], // one summary per finished season
    done: false,
  };
}

/** Transfers between seasons: clubs trade bench players with each other,
 * so squads genuinely change from one season to the next. Returns a list
 * of the moves, for the season-summary screen. */
export function runTransfers(squads, rng) {
  const moves = [];
  const ids = Object.keys(squads);
  const pairs = shuffle(rng, ids);
  for (let i = 0; i + 1 < pairs.length; i += 2) {
    const a = squads[pairs[i]];
    const b = squads[pairs[i + 1]];
    const ia = randInt(rng, 11, a.players.length - 1);
    const ib = randInt(rng, 11, b.players.length - 1);
    const pa = a.players[ia];
    const pb = b.players[ib];
    a.players[ia] = pb;
    b.players[ib] = pa;
    moves.push(`${pa.first} ${pa.last} (${a.club.short}) ⇄ ${pb.first} ${pb.last} (${b.club.short})`);
  }
  return moves;
}

/** End of season: promotion/relegation between the divisions and the
 * season summary for the career history. */
export function finishSeason(career, squads) {
  const leagueTable = sortTable(career.league.table);
  const champion = leagueTable[0];
  const relegated = leagueTable.slice(-3).map((r) => r.clubId);
  const div2 = createSeason(squads, 2, career.seed + career.seasonNumber * 31);
  playAllRounds(div2, squads);
  const div2Table = sortTable(div2.table);
  const promoted = div2Table.slice(0, 3).map((r) => r.clubId);
  // Swap the divisions: relegated clubs drop to Division 2, promoted rise.
  for (const id of relegated) CLUBS.find((c) => c.id === id).div = 2;
  for (const id of promoted) CLUBS.find((c) => c.id === id).div = 1;
  const summary = {
    season: career.seasonNumber,
    champion: champion.clubId,
    cupWinner: career.cup.champion,
    relegated, promoted,
    topScorer: topScorers(career.league, 1)[0] || null,
    totalGoals: totalGoals(career.league),
  };
  career.history.push(summary);
  return summary;
}

/** Start the next season of a career, or mark it done after season 5. */
export function nextSeason(career, squads) {
  if (career.seasonNumber >= career.totalSeasons) {
    career.done = true;
    return false;
  }
  career.seasonNumber++;
  career.league = createSeason(squads, 1, career.seed + career.seasonNumber * 7);
  career.cup = createCup(squads, career.seed + career.seasonNumber * 13);
  return true;
}
