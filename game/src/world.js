// The game's rules and state, with no drawing and no browser in it: Maren walking the
// headland, the hotspots she can reach, the flags the story sets, the storm clock, the
// dialogue queue, and the win and lose states. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.

import { FIELD, HOTSPOTS, SCORE, STORM_SECONDS, WALK_SPEED } from './config.js';
import { createInventory, ITEM_CLOTH, ITEM_MATCHES } from './inventory.js';
import { CHEST_OPEN_LINES, LOOK_LINES, OPENING_LINES, SPEAKER_MAREN, finnLines, gullLines } from './dialogue.js';
import { STEP_CHEST, STEP_LIT, STEP_OILED, STEP_POLISHED, lampNeeds, useItemOn, visitLampRoom } from './puzzles.js';

export const EVENT_ARRIVED = 1;
export const EVENT_PICKUP = 2;
export const EVENT_STEP = 4;
export const EVENT_WIN = 8;
export const EVENT_LOSE = 16;
export const EVENT_DIALOGUE = 32;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HELP = 'help';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

export function createWorld(random) {
  const inventory = createInventory();
  const flags = {
    metFinn: false,
    chestOpen: false,
    oiled: false,
    polished: false,
    lit: false,
    looked: {},
    gullVisits: 0,
  };
  const maren = { x: 238, y: FIELD.groundY, targetX: null, walking: false, facing: 1, bob: 0 };
  const dialogue = { active: false, lines: [], index: 0, speaker: '', text: '' };
  const state = {
    screen: SCREEN_TITLE,
    maren,
    flags,
    inventory,
    dialogue,
    stormLeft: STORM_SECONDS,
    elapsed: 0,
    clicks: 0,
    score: 0,
    stepsDone: [],
    pendingHotspot: null,
    pendingItem: null,
    hovered: null,
    message: '',
    messageTimer: 0,
    wonAt: null,
    best: 0,
    muted: false,
    stars: [],
    waves: [],
    beamAngle: -0.5,
    gullHop: 0,
    smoke: 0,
  };

  function reset() {
    maren.x = 238;
    maren.targetX = null;
    maren.walking = false;
    maren.facing = 1;
    maren.bob = 0;
    flags.metFinn = false;
    flags.chestOpen = false;
    flags.oiled = false;
    flags.polished = false;
    flags.lit = false;
    flags.looked = {};
    flags.gullVisits = 0;
    inventory.reset();
    dialogue.active = false;
    dialogue.lines = [];
    dialogue.index = 0;
    dialogue.speaker = '';
    dialogue.text = '';
    state.screen = SCREEN_PLAY;
    state.stormLeft = STORM_SECONDS;
    state.elapsed = 0;
    state.clicks = 0;
    state.score = 0;
    state.stepsDone = [];
    state.pendingHotspot = null;
    state.pendingItem = null;
    state.hovered = null;
    state.message = '';
    state.messageTimer = 0;
    state.wonAt = null;
    state.beamAngle = -0.5;
    state.gullHop = 0;
    state.smoke = 0;
  }

  /** Open a dialogue: the first line shows, the rest wait for a click or Space. */
  function speak(lines) {
    dialogue.lines = lines;
    dialogue.index = 0;
    dialogue.active = true;
    dialogue.speaker = lines[0].speaker;
    dialogue.text = lines[0].text;
    return EVENT_DIALOGUE;
  }

  /** Advance one line; returns true while dialogue is still open. */
  function advanceDialogue() {
    if (!dialogue.active) return false;
    dialogue.index += 1;
    if (dialogue.index >= dialogue.lines.length) {
      dialogue.active = false;
      dialogue.lines = [];
      dialogue.speaker = '';
      dialogue.text = '';
      return false;
    }
    dialogue.speaker = dialogue.lines[dialogue.index].speaker;
    dialogue.text = dialogue.lines[dialogue.index].text;
    return true;
  }

  function showMessage(text, seconds) {
    state.message = text;
    state.messageTimer = seconds;
  }

  function addScore(points) {
    state.score += points;
  }

  /** The score the win screen shows: steps earned, plus what the clock left behind. */
  function finalScore() {
    if (state.wonAt === null) return state.score;
    const bonus = Math.max(0, SCORE.winBase - Math.floor(state.wonAt) * SCORE.winPerSecond);
    return state.score + bonus;
  }

  function hotspotById(id) {
    return HOTSPOTS.find((hotspot) => hotspot.id === id) || null;
  }

  /** Click a hotspot: Maren walks there first, then the visit happens on arrival. */
  function clickHotspot(id) {
    const hotspot = hotspotById(id);
    if (hotspot === null || state.screen !== SCREEN_PLAY || dialogue.active) return 0;
    state.clicks += 1;
    state.pendingHotspot = id;
    state.pendingItem = inventory.selected() === null ? null : inventory.selected().id;
    maren.targetX = hotspot.walkX;
    maren.walking = true;
    return 0;
  }

  /** What happens when Maren reaches the hotspot she walked to. */
  function arrive() {
    const id = state.pendingHotspot;
    const itemId = state.pendingItem;
    state.pendingHotspot = null;
    state.pendingItem = null;
    if (id === null) return EVENT_ARRIVED;
    let events = EVENT_ARRIVED;

    if (itemId !== null) {
      const result = useItemOn(itemId, id, flags);
      inventory.select(null);
      if (result.landed) {
        events |= EVENT_STEP;
        if (result.step === STEP_CHEST) {
          inventory.add(ITEM_CLOTH);
          events |= EVENT_PICKUP;
          addScore(SCORE.puzzleStep);
          state.stepsDone.push(STEP_CHEST);
        } else if (result.step === STEP_OILED) {
          addScore(SCORE.puzzleStep);
          state.stepsDone.push(STEP_OILED);
        } else if (result.step === STEP_POLISHED) {
          addScore(SCORE.puzzleStep);
          state.stepsDone.push(STEP_POLISHED);
        } else if (result.step === STEP_LIT) {
          addScore(SCORE.puzzleStep);
          state.stepsDone.push(STEP_LIT);
          state.wonAt = state.elapsed;
          state.screen = SCREEN_WON;
          events |= EVENT_WIN;
        }
        // The win screen tells the lighting itself; every other step speaks its line.
        if (result.lines !== null && result.step !== STEP_LIT) events |= speak(result.lines);
        else showMessage(result.message, 3);
      } else {
        showMessage(result.message, 3.5);
      }
      return events;
    }

    if (id === 'finn') {
      const lines = finnLines(flags);
      if (!flags.metFinn) {
        flags.metFinn = true;
        inventory.add(ITEM_MATCHES);
        events |= EVENT_PICKUP;
        addScore(SCORE.firstTalk);
      }
      events |= speak(lines);
      return events;
    }
    if (id === 'gull') {
      flags.gullVisits += 1;
      addScore(flags.gullVisits === 1 ? SCORE.firstTalk : 0);
      events |= speak(gullLines(flags.gullVisits));
      return events;
    }
    if (id === 'lamp') {
      events |= speak([{ speaker: SPEAKER_MAREN, text: visitLampRoom(flags) }]);
      return events;
    }
    if (id === 'chest' && flags.chestOpen) {
      events |= speak([{ speaker: SPEAKER_MAREN, text: 'The chest stands open, empty now but for the smell of salt and beeswax. The cloth did its work.' }]);
      return events;
    }
    const look = LOOK_LINES[id];
    if (look) {
      const first = !flags.looked[id];
      flags.looked[id] = true;
      if (first) addScore(SCORE.firstLook);
      events |= speak([{ speaker: SPEAKER_MAREN, text: first ? look.first : look.again }]);
      return events;
    }
    return events;
  }

  /** One fixed step. Walking, the storm clock, the beam and the gull all move here. */
  function step(dt) {
    let events = 0;
    if (state.screen !== SCREEN_PLAY) return events;
    state.elapsed += dt;
    if (state.messageTimer > 0) state.messageTimer = Math.max(0, state.messageTimer - dt);
    state.smoke += dt;
    state.gullHop += dt;

    if (!flags.lit) {
      state.stormLeft -= dt;
      if (state.stormLeft <= 0) {
        state.stormLeft = 0;
        state.screen = SCREEN_LOST;
        return EVENT_LOSE;
      }
    } else {
      state.beamAngle += dt * 0.45;
    }

    if (maren.walking && maren.targetX !== null) {
      const distance = maren.targetX - maren.x;
      const stride = WALK_SPEED * dt;
      maren.facing = distance >= 0 ? 1 : -1;
      if (Math.abs(distance) <= stride) {
        maren.x = maren.targetX;
        maren.targetX = null;
        maren.walking = false;
        maren.bob = 0;
        events |= arrive();
      } else {
        maren.x += Math.sign(distance) * stride;
        maren.bob += dt * 9;
      }
    }
    return events;
  }

  function startGame() {
    reset();
    speak(OPENING_LINES);
  }

  reset();
  state.screen = SCREEN_TITLE;
  return {
    state,
    reset,
    startGame,
    step,
    speak,
    advanceDialogue,
    showMessage,
    addScore,
    finalScore,
    clickHotspot,
    hotspotById,
    arrive,
    lampNeeds: () => lampNeeds(flags),
  };
}
