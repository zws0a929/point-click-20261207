// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between six screens: title, play, paused, help, won and lost.
//
// ?seed=N fixes the stars and the waves. ?shot=1..4 (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot. ?selftest=1 runs the scripted checks below instead of the loop and
// reports them in window.__selftest.
import { BEST_KEY, FIELD, HOTSPOTS, STEP } from './config.js';
import { createRandom, makeStars, makeWaves } from './rng.js';
import {
  createWorld,
  EVENT_ARRIVED,
  EVENT_LOSE,
  EVENT_PICKUP,
  EVENT_STEP,
  EVENT_WIN,
  SCREEN_HELP,
  SCREEN_LOST,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  SCREEN_WON,
} from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_CYCLE,
  ACTION_HELP,
  ACTION_MUTE,
  ACTION_PAUSE,
  ACTION_RESTART,
  createInput,
} from './input.js';
import { buttonAt, createRenderer, hotspotAt, inventorySlotAt } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shotParam = Number.parseInt(params.get('shot') ?? '', 10);
const shot = Number.isInteger(shotParam) && shotParam >= 1 && shotParam <= 4 ? shotParam : null;
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;
const selftest = params.get('selftest') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

// Probe hook: the live validation drives the real page through this handle.
window.__game = { world };

// The sky and the sea are fixed for one seed, so the scene never re-rolls mid-game.
world.state.stars = makeStars(random, 90, FIELD.width, 380);
world.state.waves = makeWaves(random, 26, FIELD.width);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

// ---- the scripted self-test ------------------------------------------------

/** Drive the real game through its whole puzzle chain and report every check. */
function runSelfTest() {
  const lines = [];
  let passed = 0;
  let failed = 0;
  let errors = 0;
  const onError = () => {
    errors += 1;
  };
  window.addEventListener('error', onError);

  function check(name, ok, detail) {
    if (ok) {
      passed += 1;
      lines.push(`PASS ${name}`);
    } else {
      failed += 1;
      lines.push(`FAIL ${name}${detail === undefined ? '' : ` — ${detail}`}`);
    }
  }

  function walkUntilIdle(limit) {
    for (let index = 0; index < (limit || 1200); index += 1) {
      world.step(STEP);
      if (!world.state.maren.walking) return true;
    }
    return false;
  }

  function closeDialogue(limit) {
    for (let index = 0; index < (limit || 12); index += 1) {
      if (!world.advanceDialogue()) return true;
    }
    return false;
  }

  try {
    const state = world.state;
    check('world loads: 6 hotspots, Maren at the cottage', HOTSPOTS.length === 6 && state.maren.x === 238);
    check('inventory starts with key and oil can', state.inventory.list().length === 2 && state.inventory.has('key') && state.inventory.has('oil'));
    check('stars and waves are seeded', state.stars.length === 90 && state.waves.length === 26);

    world.startGame();
    check('start: playing, opening dialogue open', state.screen === SCREEN_PLAY && state.dialogue.active && state.dialogue.speaker === 'Maren');
    check('dialogue advances and closes', closeDialogue() && !state.dialogue.active);

    // Walk to Finn and talk: he remembers the meeting and hands over the matches.
    world.clickHotspot('finn');
    check('walk to Finn completes', walkUntilIdle());
    check('Finn talked, matches gained', state.dialogue.active && state.flags.metFinn && state.inventory.has('matches'));
    check('Finn dialogue closes', closeDialogue() && !state.dialogue.active);

    // The chest: brass key, then the cloth.
    state.inventory.select('key');
    world.clickHotspot('chest');
    check('walk to the chest completes', walkUntilIdle());
    check('chest opens, lens cloth gained', state.flags.chestOpen && state.inventory.has('cloth'));
    check('chest dialogue closes', closeDialogue() && !state.dialogue.active);

    // The lamp room: oil the gears, polish the lens, strike the match.
    state.inventory.select('oil');
    world.clickHotspot('lamp');
    check('walk to the lighthouse completes', walkUntilIdle());
    check('gears oiled', state.flags.oiled && state.stepsDone.includes('oiled'));
    check('oil dialogue closes', closeDialogue() && !state.dialogue.active);
    state.inventory.select('cloth');
    world.clickHotspot('lamp');
    check('lens polished', walkUntilIdle() && state.flags.polished && state.stepsDone.includes('polished'));
    check('polish dialogue closes', closeDialogue() && !state.dialogue.active);
    state.inventory.select('matches');
    world.clickHotspot('lamp');
    check('lamp lit, win screen', walkUntilIdle() && state.flags.lit && state.screen === SCREEN_WON);
    check('win score is positive', world.finalScore() > 0, `finalScore=${world.finalScore()}`);
    check('no dialogue left open on the win screen', !state.dialogue.active);

    // Restart: everything the story set is cleared.
    world.startGame();
    check(
      'restart resets flags and inventory',
      !state.flags.chestOpen && !state.flags.oiled && !state.flags.polished && !state.flags.lit && state.inventory.list().length === 2 && state.stormLeft === 360,
    );
    check('restart reopens the opening dialogue', state.dialogue.active);
    closeDialogue();

    // Click-to-walk on bare ground, and the wrong item on the wrong thing.
    state.maren.x = 300;
    state.maren.targetX = 900;
    state.maren.walking = true;
    let arrived = false;
    for (let index = 0; index < 1200; index += 1) {
      world.step(STEP);
      if (!state.maren.walking) {
        arrived = true;
        break;
      }
    }
    check('click-to-walk reaches the ground point', arrived && state.maren.x === 900);
    state.inventory.select('oil');
    world.clickHotspot('telescope');
    check('oil on the telescope is refused, politely', walkUntilIdle() && !state.flags.oiled && state.messageTimer > 0);
    state.inventory.select(null);

    // The lose path, on a fresh world so this one stays playable.
    const lost = createWorld(createRandom(99));
    lost.startGame();
    lost.state.dialogue.active = false;
    lost.state.stormLeft = 0.05;
    let lostScreen = false;
    for (let index = 0; index < 60; index += 1) {
      lost.step(STEP);
      if (lost.state.screen === SCREEN_LOST) {
        lostScreen = true;
        break;
      }
    }
    check('storm clock running out loses the game', lostScreen);

    // Hit-testing: the renderer's geometry answers the pointer.
    check('hotspot hit-test finds the chest', hotspotAt(368, 600) === 'chest');
    check('hotspot hit-test finds the lamp room', hotspotAt(1092, 340) === 'lamp');
    check('inventory hit-test finds slot 1', inventorySlotAt(30, 690, 2) === 0);
    check('button hit-test finds Help', buttonAt(1010, 690) === 'help');
  } catch (err) {
    failed += 1;
    lines.push(`FAIL self-test threw — ${err && err.message ? err.message : String(err)}`);
  }

  window.removeEventListener('error', onError);
  check('zero console errors during the self-test', errors === 0, `${errors} error(s)`);
  const result = { passed, failed, errors, lines };
  window.__selftest = result;
  for (const line of lines) console.log(`[selftest] ${line}`);
  console.log(`[selftest] ${failed === 0 ? 'PASS' : 'FAIL'} ${passed}/${passed + failed}`);
}

// ---- the live game ---------------------------------------------------------

function runShot() {
  const screen = stageShot(shot, { world });
  let painted = 0;
  function paint() {
    renderer.draw(world.state, screen, readBest());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, {
    toLogical: renderer.toLogical,
    onMove(x, y) {
      const state = world.state;
      state.hoverX = x;
      state.hoverY = y;
      state.hovered = x < 0 ? null : hotspotAt(x, y);
      state.hoveredButton = buttonAt(x, y);
      if (state.hovered !== null || state.hoveredButton !== null || (x >= 0 && inventorySlotAt(x, y, state.inventory.list().length) !== -1)) {
        canvas.style.cursor = 'pointer';
      } else {
        canvas.style.cursor = 'default';
      }
    },
    onClick(x, y) {
      audio.unlock();
      const state = world.state;
      audio.click();
      if (state.screen === SCREEN_TITLE || state.screen === SCREEN_WON || state.screen === SCREEN_LOST) {
        startGame();
        return;
      }
      if (state.screen === SCREEN_PAUSED || state.screen === SCREEN_HELP) {
        resumeGame();
        return;
      }
      if (state.screen !== SCREEN_PLAY) return;
      if (state.dialogue.active) {
        world.advanceDialogue();
        return;
      }
      const button = buttonAt(x, y);
      if (button !== null) {
        pressButton(button);
        return;
      }
      const slot = inventorySlotAt(x, y, state.inventory.list().length);
      if (slot !== -1) {
        const item = state.inventory.list()[slot];
        if (item) {
          state.inventory.select(item.id);
          announce(`${item.name} selected. Click something to use it on.`);
        }
        return;
      }
      const hotspot = hotspotAt(x, y);
      if (hotspot !== null) {
        world.clickHotspot(hotspot);
        return;
      }
      // Bare ground: walk there.
      if (y > 512 && y < 664) {
        state.pendingHotspot = null;
        state.pendingItem = null;
        state.maren.targetX = Math.min(1200, Math.max(120, x));
        state.maren.walking = true;
      }
    },
    onRightClick() {
      const state = world.state;
      if (state.screen !== SCREEN_PLAY) return;
      if (state.inventory.selected() !== null) {
        state.inventory.select(null);
        announce('Put away.');
      } else if (state.maren.walking) {
        state.maren.walking = false;
        state.maren.targetX = null;
        state.pendingHotspot = null;
        state.pendingItem = null;
      }
    },
  });

  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastStepSound = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.startGame();
    screen = SCREEN_PLAY;
    accumulator = 0;
    announce('Playing. The lamp is dark and the storm ship is coming.');
  }

  function resumeGame() {
    screen = SCREEN_PLAY;
    announce('Playing.');
  }

  function pauseGame() {
    screen = SCREEN_PAUSED;
    announce('Paused.');
  }

  function pressButton(id) {
    const state = world.state;
    if (id === 'help') {
      screen = SCREEN_HELP;
      announce('Help. Press H or click to return.');
    } else if (id === 'sound') {
      audio.setMuted(!audio.isMuted());
      state.muted = audio.isMuted();
      announce(audio.isMuted() ? 'Sound off.' : 'Sound on.');
    } else if (id === 'pause') {
      if (screen === SCREEN_PLAY) pauseGame();
      else if (screen === SCREEN_PAUSED) resumeGame();
    } else if (id === 'restart') {
      startGame();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const slot = input.takeSlot();
    const state = world.state;
    if (slot > 0) {
      const items = state.inventory.list();
      if (slot <= items.length) {
        state.inventory.select(items[slot - 1].id);
        announce(`${items[slot - 1].name} selected.`);
      }
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_WON || screen === SCREEN_LOST) startGame();
      else if (screen === SCREEN_PAUSED || screen === SCREEN_HELP) resumeGame();
      else if (screen === SCREEN_PLAY && state.dialogue.active) world.advanceDialogue();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) pauseGame();
      else if (screen === SCREEN_PAUSED) resumeGame();
    }
    if (actions & ACTION_HELP) {
      if (screen === SCREEN_PLAY) screen = SCREEN_HELP;
      else if (screen === SCREEN_HELP) resumeGame();
    }
    if (actions & ACTION_RESTART) startGame();
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.isMuted());
      state.muted = audio.isMuted();
    }
    if (actions & ACTION_CYCLE) {
      const current = state.hovered === null ? -1 : HOTSPOTS.findIndex((hotspot) => hotspot.id === state.hovered);
      const next = HOTSPOTS[(current + 1) % HOTSPOTS.length];
      state.hovered = next.id;
      state.hoverX = next.x + next.w / 2;
      state.hoverY = next.y + next.h / 2;
      announce(`${next.verb} ${next.name}.`);
    }
  }

  function step() {
    const events = world.step(STEP);
    if (events & EVENT_WIN) {
      audio.win();
      const final = world.finalScore();
      if (final > best) {
        best = final;
        saveBest(best);
      }
      announce(`The light is lit! Score ${final}. Best ${best}.`);
    } else if (events & EVENT_LOSE) {
      audio.denied();
      announce('Too late. The storm ship struck the rocks.');
    } else if (events & EVENT_STEP) {
      audio.puzzle();
    } else if (events & EVENT_PICKUP) {
      audio.pickup();
    } else if (events & EVENT_ARRIVED) {
      audio.click();
    }
    if (world.state.screen === SCREEN_WON) screen = SCREEN_WON;
    else if (world.state.screen === SCREEN_LOST) screen = SCREEN_LOST;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
      const state = world.state;
      if (state.maren.walking && now - lastStepSound > 280) {
        lastStepSound = now;
        audio.step();
      }
      if (!state.flags.lit) audio.horn(state.elapsed);
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the storm ship arrive unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('The Lighthouse Keeper\u2019s Last Light. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (selftest) runSelfTest();
else if (shot !== null) runShot();
else runGame();
