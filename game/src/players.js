// players.js — one job: build every squad. Each club gets 16 players
// (11 starters + 5 substitutes) with ratings for pace, passing, shooting,
// defending and stamina, plus one or two traits from the 24. Squads are
// built from a seeded RNG, so the same seed always builds the same players.

import { CLUBS, FIRST_NAMES, LAST_NAMES, TRAITS } from './config.js';
import { makeRng, pick, randInt, shuffle } from './random.js';

const SQUAD_SIZE = 16; // 11 starters + 5 substitutes

/** Overall rating of one player, 40-99. */
export function playerOverall(p) {
  return Math.round((p.pace + p.passing + p.shooting + p.defending + p.stamina) / 5);
}

/** A player's short display name: first initial + last name. */
export function playerShortName(p) {
  return `${p.first[0]}. ${p.last}`;
}

/** Build one player: ratings depend on role, traits are picked by seed. */
function buildPlayer(rng, first, last, number, role, clubStrength) {
  const base = clubStrength + randInt(rng, -6, 8);
  const roll = (lo, hi) => Math.max(40, Math.min(99, base + randInt(rng, lo, hi)));
  const p = {
    first, last, number, role,
    pace: roll(-4, 10), passing: roll(-4, 10), shooting: roll(-4, 10),
    defending: roll(-4, 10), stamina: roll(-2, 12),
    traits: [],
  };
  // Role shapes the ratings: keepers defend, strikers shoot, and so on.
  if (role === 'GK') { p.defending = roll(4, 14); p.shooting = roll(-16, -6); p.pace = roll(-10, 0); }
  if (role === 'DF') { p.defending = roll(2, 12); p.shooting = roll(-12, -2); }
  if (role === 'MF') { p.passing = roll(2, 12); }
  if (role === 'FW') { p.shooting = roll(2, 12); p.pace = roll(0, 10); p.defending = roll(-14, -4); }
  for (const k of ['pace', 'passing', 'shooting', 'defending', 'stamina']) {
    p[k] = Math.max(40, Math.min(99, p[k]));
  }
  const traitCount = rng() < 0.35 ? 2 : 1;
  const pool = shuffle(rng, TRAITS.map((t) => t.name));
  p.traits = pool.slice(0, traitCount);
  return p;
}

/** Build every club's squad. Seed 20261207 keeps the database fixed. */
export function buildAllSquads(seed = 20261207) {
  const rng = makeRng(seed);
  const squads = {};
  const usedNames = new Set();
  for (const club of CLUBS) {
    // Stronger clubs get stronger squads: Division 1 clubs 62-78, Division 2 55-66.
    const clubStrength = club.div === 1 ? randInt(rng, 62, 78) : randInt(rng, 55, 66);
    const players = [];
    const roles = ['GK', 'DF', 'DF', 'DF', 'DF', 'MF', 'MF', 'MF', 'MF', 'FW', 'FW',
      'GK', 'DF', 'MF', 'MF', 'FW'];
    for (let i = 0; i < SQUAD_SIZE; i++) {
      let first = pick(rng, FIRST_NAMES);
      let last = pick(rng, LAST_NAMES);
      let guard = 0;
      while (usedNames.has(`${first} ${last}`) && guard < 40) {
        first = pick(rng, FIRST_NAMES);
        last = pick(rng, LAST_NAMES);
        guard++;
      }
      usedNames.add(`${first} ${last}`);
      players.push(buildPlayer(rng, first, last, i + 1, roles[i], clubStrength));
    }
    squads[club.id] = { club, players, strength: clubStrength };
  }
  return squads;
}

/** The 11 starters of a squad, in shirt-number order. */
export function starters(squad) {
  return squad.players.slice(0, 11);
}

/** The 5 substitutes of a squad. */
export function substitutes(squad) {
  return squad.players.slice(11);
}

/** Average overall of a squad's starters. */
export function squadRating(squad) {
  const s = starters(squad);
  return Math.round(s.reduce((n, p) => n + playerOverall(p), 0) / s.length);
}

/** Total players across all squads (24 clubs x 16). */
export function totalPlayers(squads) {
  return Object.values(squads).reduce((n, s) => n + s.players.length, 0);
}
