// The screenshot scenes behind ?shot=1..4. Each one puts the game into a fixed,
// composed state at boot — the real rules, the real renderer, a fixed clock — so a
// headless capture shows a real frame of the game with no input and no timing luck.
// Shot 1 is the cover: the whole scene, Maren walking, a dialogue line, and the
// inventory strip with its two starting objects.

import { ITEM_CLOTH, ITEM_MATCHES } from './inventory.js';
import { OPENING_LINES, SPEAKER_FINN, SPEAKER_MAREN } from './dialogue.js';
import { SCREEN_PLAY, SCREEN_WON } from './world.js';

/**
 * Set the game to the named scene (1-4; any other value is 1) and return the screen
 * to draw over it. The caller paints it twice and sets window.__shotReady.
 */
export function stageShot(shot, game) {
  const { world } = game;
  const state = world.state;
  const flags = state.flags;

  world.startGame();
  state.dialogue.active = false;
  state.dialogue.lines = [];
  state.screen = SCREEN_PLAY;

  if (shot === 2) {
    // Mid-play: Finn is talking, and he remembers. The chest stands open, the
    // cloth and Finn's matches are in the strip, Maren is at the chest.
    flags.metFinn = true;
    flags.chestOpen = true;
    state.inventory.add(ITEM_CLOTH);
    state.inventory.add(ITEM_MATCHES);
    state.maren.x = 396;
    state.maren.facing = -1;
    state.stormLeft = 240;
    state.elapsed = 120;
    state.score = 22;
    world.speak([
      { speaker: SPEAKER_FINN, text: 'So you opened your father\u2019s chest. He kept his lens cloth in there, and a note, if I recall. Read it twice.' },
      { speaker: SPEAKER_MAREN, text: 'The note says: oil first, polish second, flame last. I won\u2019t forget it.' },
    ]);
    return SCREEN_PLAY;
  }

  if (shot === 3) {
    // The inventory-use moment: Maren at the lighthouse, the lens cloth selected,
    // the gears already oiled, the hint line telling her what is left.
    flags.metFinn = true;
    flags.chestOpen = true;
    flags.oiled = true;
    state.inventory.add(ITEM_CLOTH);
    state.inventory.add(ITEM_MATCHES);
    state.inventory.select(ITEM_CLOTH);
    state.maren.x = 1088;
    state.maren.facing = 1;
    state.stormLeft = 150;
    state.elapsed = 210;
    state.score = 32;
    state.stepsDone = ['chest', 'oiled'];
    world.speak([
      { speaker: SPEAKER_MAREN, text: 'The gears turn smooth now. Polish the lens, then strike a match.' },
    ]);
    return SCREEN_PLAY;
  }

  if (shot === 4) {
    // Victory: the lamp burns, the beam sweeps, the ship turns for the light.
    flags.metFinn = true;
    flags.chestOpen = true;
    flags.oiled = true;
    flags.polished = true;
    flags.lit = true;
    state.inventory.add(ITEM_CLOTH);
    state.inventory.add(ITEM_MATCHES);
    state.maren.x = 1000;
    state.maren.facing = 1;
    state.stormLeft = 96;
    state.elapsed = 264;
    state.wonAt = 252;
    state.score = 42;
    state.stepsDone = ['chest', 'oiled', 'polished', 'lit'];
    state.beamAngle = 0.6;
    state.screen = SCREEN_WON;
    return SCREEN_WON;
  }

  // Shot 1, the cover: Maren walking to the chest, her opening line on screen,
  // the whole headland behind her, key and oil can in the strip.
  state.maren.x = 520;
  state.maren.targetX = 368;
  state.maren.walking = true;
  state.maren.facing = 1;
  state.maren.bob = 0.6;
  state.stormLeft = 312;
  state.elapsed = 48;
  state.score = 0;
  world.speak(OPENING_LINES);
  return SCREEN_PLAY;
}
