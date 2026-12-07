// tactics.js — one job: the tactics board. Which formation a team plays,
// how hard it presses, how fast it moves the ball, and how attacking its
// mentality is. The match engine reads pressing and tempo; the tactics
// screen lets the player change them before kick-off.

import { FORMATIONS } from './config.js';
import { formationByName } from './teams.js';

/** A fresh tactics board for a club: 4-4-2, balanced pressing and tempo. */
export function createTactics(clubId) {
  return {
    clubId,
    formation: '4-4-2',
    pressing: 50, // 0 = drop off, 100 = press all over the pitch
    tempo: 50, // 0 = slow build-up, 100 = direct and fast
    mentality: 50, // 0 = defend the lead, 100 = all-out attack
  };
}

/** All 8 formations with their style line, for the tactics screen. */
export function listFormations() {
  return FORMATIONS.map((f) => ({ name: f.name, style: f.style }));
}

/** Switch formation; returns false when the name is not one of the 8. */
export function setFormation(tactics, name) {
  const f = formationByName(name);
  if (!f) return false;
  tactics.formation = f.name;
  return true;
}

/** Move a slider (pressing, tempo or mentality) by a step, clamped 0-100. */
export function nudgeSlider(tactics, key, delta) {
  if (!(key in tactics) || typeof tactics[key] !== 'number') return false;
  tactics[key] = Math.max(0, Math.min(100, tactics[key] + delta));
  return true;
}

/** The formation object the tactics board currently picks. */
export function currentFormation(tactics) {
  return formationByName(tactics.formation);
}

/** How the board reads in one line, for the tactics screen header. */
export function tacticsSummary(tactics) {
  const f = currentFormation(tactics);
  const press = tactics.pressing >= 66 ? 'High press' : tactics.pressing >= 33 ? 'Balanced press' : 'Drop off';
  const tempo = tactics.tempo >= 66 ? 'Fast tempo' : tactics.tempo >= 33 ? 'Normal tempo' : 'Slow build-up';
  const ment = tactics.mentality >= 66 ? 'Attacking' : tactics.mentality >= 33 ? 'Balanced' : 'Defensive';
  return `${f.name} — ${f.style} · ${press} · ${tempo} · ${ment}`;
}

/**
 * How tactics feed the match engine: pressing lifts the pressers' speed
 * and stamina cost, tempo shortens the carrier's decision pause, and
 * mentality pushes the shape up the pitch.
 */
export function tacticsModifiers(tactics) {
  return {
    pressSpeed: 1 + (tactics.pressing - 50) / 250,
    decisionPause: 0.42 - (tactics.tempo - 50) / 500,
    shapePush: (tactics.mentality - 50) / 50, // -1..1, in fractions of 60px
  };
}
