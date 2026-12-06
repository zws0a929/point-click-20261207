// The story's puzzle chain, and nothing else: each step is a use of one thing on
// another, in the order Maren's father wrote down — oil first, polish second, flame
// last. A step only lands when its conditions hold; otherwise the game answers with
// a line that says what is missing, so the player is never left guessing. Every step
// returns what happened, and the world turns that into dialogue, sound and score.

import { ITEM_CLOTH, ITEM_KEY, ITEM_MATCHES, ITEM_OIL } from './inventory.js';
import { CHEST_OPEN_LINES, STEP_LINES, useFeedback } from './dialogue.js';

export const STEP_CHEST = 'chest';
export const STEP_OILED = 'oiled';
export const STEP_POLISHED = 'polished';
export const STEP_LIT = 'lit';

/**
 * Use `itemId` on `hotspotId`. Returns { landed, step, lines, message } — `landed`
 * when a puzzle step actually happened, `step` naming it, `lines` the dialogue to
 * speak, and `message` the one-line feedback when nothing landed.
 */
export function useItemOn(itemId, hotspotId, flags) {
  if (hotspotId === 'chest' && itemId === ITEM_KEY && !flags.chestOpen) {
    flags.chestOpen = true;
    return { landed: true, step: STEP_CHEST, lines: CHEST_OPEN_LINES, message: 'The chest is open.' };
  }
  if (hotspotId === 'lamp' && itemId === ITEM_OIL && !flags.oiled) {
    flags.oiled = true;
    return { landed: true, step: STEP_OILED, lines: [{ speaker: 'Maren', text: STEP_LINES.oiled }], message: 'The gears are oiled.' };
  }
  if (hotspotId === 'lamp' && itemId === ITEM_CLOTH && !flags.polished) {
    flags.polished = true;
    return { landed: true, step: STEP_POLISHED, lines: [{ speaker: 'Maren', text: STEP_LINES.polished }], message: 'The lens is polished.' };
  }
  if (hotspotId === 'lamp' && itemId === ITEM_MATCHES && flags.oiled && flags.polished && !flags.lit) {
    flags.lit = true;
    return { landed: true, step: STEP_LIT, lines: [{ speaker: 'Maren', text: STEP_LINES.lit }], message: 'The lamp is lit!' };
  }
  return { landed: false, step: null, lines: null, message: useFeedback(itemId, hotspotId, flags) };
}

/** What the lamp room still needs, in the order the work must be done. */
export function lampNeeds(flags) {
  const needs = [];
  if (!flags.oiled) needs.push('oil the gears');
  if (!flags.polished) needs.push('polish the lens');
  if (!flags.lit) needs.push('strike a match');
  return needs;
}

/**
 * Walk up to the lamp room with nothing in hand: Maren climbs, looks, and reports
 * what is left — or, if everything is ready, reminds the player to strike a match.
 */
export function visitLampRoom(flags) {
  if (flags.lit) return 'The lamp burns bright above me. The beam sweeps out over the sea, and the ship turns for it.';
  const needs = lampNeeds(flags);
  if (needs.length === 3) {
    return 'The lamp room: dry gears, a salt-blind lens, a cold wick. Oil the gears first — father\u2019s note says so.';
  }
  if (needs.length === 2) return `Two things left up here: ${needs[0]} and ${needs[1]}.`;
  if (needs.length === 1) return `One thing left: ${needs[0]}.`;
  return 'Everything is ready. Strike a match and light the lamp.';
}
