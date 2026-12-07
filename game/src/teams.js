// teams.js — one job: everything about a team on the day. Looking a club
// up, turning a formation into pitch positions, rating a team, and
// simulating a match result between two teams for the fixtures the player
// does not play (league rounds, cup ties, Division 2).

import { CLUBS, FORMATIONS, PITCH } from './config.js';
import { squadRating, starters } from './players.js';
import { randInt } from './random.js';

/** Find a club by id. */
export function clubById(id) {
  return CLUBS.find((c) => c.id === id);
}

/** Find a formation by name. */
export function formationByName(name) {
  return FORMATIONS.find((f) => f.name === name) || FORMATIONS[0];
}

/**
 * Starting positions for a team on the pitch, from a formation. Team 0
 * attacks left-to-right, team 1 right-to-left: the formation is mirrored.
 * Returns [{x, y, role}] in canvas pixels.
 */
export function formationPositions(formation, attackingRight) {
  return formation.slots.map((slot) => {
    const fx = attackingRight ? slot.x : 1 - slot.x;
    return {
      x: PITCH.x + fx * PITCH.w,
      y: PITCH.y + slot.y * PITCH.h,
      role: slot.role,
    };
  });
}

/** A team's average starter rating. */
export function teamRating(squad) {
  return squadRating(squad);
}

/** Attack and defence strength of a squad, 0-100. */
export function teamStrengths(squad) {
  const s = starters(squad);
  const avg = (key) => s.reduce((n, p) => n + p[key], 0) / s.length;
  const fw = s.filter((p) => p.role === 'FW');
  const attack = Math.round((avg('shooting') + avg('pace') + (fw.length ? fw.reduce((n, p) => n + p.shooting, 0) / fw.length : 70)) / 3);
  const defence = Math.round((avg('defending') + avg('pace')) / 2);
  return { attack, defence };
}

/**
 * Simulate a full match result between two squads without playing it out:
 * expected goals come from the attack/defence gap, then Poisson-style
 * goals are drawn from the seeded RNG. Returns {home, away}.
 */
export function simulateResult(rng, homeSquad, awaySquad) {
  const h = teamStrengths(homeSquad);
  const a = teamStrengths(awaySquad);
  const homeXg = 1.35 + (h.attack - a.defence) / 22;
  const awayXg = 1.15 + (a.attack - h.defence) / 22;
  const goals = (xg) => {
    let g = 0;
    let l = Math.exp(-Math.max(0.15, xg));
    let p = 1;
    do { g++; p *= rng(); } while (p > l && g < 8);
    return g - 1;
  };
  return { home: goals(homeXg), away: goals(awayXg) };
}

/** Points from a result: 3 for a win, 1 each for a draw. */
export function pointsFor(homeGoals, awayGoals) {
  if (homeGoals > awayGoals) return [3, 0];
  if (homeGoals < awayGoals) return [0, 3];
  return [1, 1];
}

/** A round-robin fixture list for a set of club ids: every club plays every
 * other twice (home and away). Returns an array of rounds; each round is an
 * array of {home, away}. */
export function roundRobinFixtures(clubIds) {
  const ids = clubIds.slice();
  if (ids.length % 2 === 1) ids.push(null);
  const n = ids.length;
  const rounds = [];
  const circle = ids.slice();
  for (let r = 0; r < n - 1; r++) {
    const round = [];
    for (let i = 0; i < n / 2; i++) {
      const home = circle[i];
      const away = circle[n - 1 - i];
      if (home !== null && away !== null) {
        // Alternate home/away by round so the return leg flips.
        round.push(r % 2 === 0 ? { home, away } : { home: away, away: home });
      }
    }
    rounds.push(round);
    // Rotate all but the first club.
    circle.splice(1, 0, circle.pop());
  }
  // Return legs: same rounds with home and away swapped.
  const secondLeg = rounds.map((round) => round.map((m) => ({ home: m.away, away: m.home })));
  return rounds.concat(secondLeg);
}

/** Random scorers for a simulated result, for the top-scorers table. */
export function pickScorers(rng, squad, count) {
  const fw = squad.players.filter((p) => p.role === 'FW' || p.role === 'MF');
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push(fw[randInt(rng, 0, fw.length - 1)]);
  }
  return out;
}
