// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is drawn in canvas code — dusk sky, sea, headland, cottage, chest,
// telescope, lighthouse, Finn, the gull and Maren — no image files, no network. Text
// that holds a number is rebuilt only when the number changes, so a frame allocates
// nothing it does not have to.

import { FIELD, FONT, FONT_UI, HOTSPOTS, PALETTE } from './config.js';
import { ITEMS } from './inventory.js';

export const BUTTON_HELP = 'help';
export const BUTTON_SOUND = 'sound';
export const BUTTON_PAUSE = 'pause';
export const BUTTON_RESTART = 'restart';

/** The strip's geometry, shared with input hit-testing. */
export const STRIP = { y: 664, height: 56, slotSize: 44, slotGap: 10, firstSlotX: 24 };
export const BUTTONS = [
  { id: BUTTON_HELP, label: 'Help', x: 1000, w: 64 },
  { id: BUTTON_SOUND, label: 'Sound', x: 1072, w: 64 },
  { id: BUTTON_PAUSE, label: 'Pause', x: 1144, w: 64 },
  { id: BUTTON_RESTART, label: 'Restart', x: 1216, w: 64 },
];
/** The dialogue panel sits just under the HUD, so the whole headland — Maren, Finn, the
 *  chest, the lighthouse — stays visible while someone is speaking. */
const DIALOGUE_BOX = { x: 340, y: 56, w: 640, h: 128 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

/** Which inventory slot, if any, a logical point falls in. */
export function inventorySlotAt(x, y, count) {
  if (y < STRIP.y + 6 || y > STRIP.y + STRIP.height - 6) return -1;
  for (let index = 0; index < count; index += 1) {
    const slotX = STRIP.firstSlotX + index * (STRIP.slotSize + STRIP.slotGap);
    if (x >= slotX && x < slotX + STRIP.slotSize) return index;
  }
  return -1;
}

/** Which strip button, if any, a logical point falls on. */
export function buttonAt(x, y) {
  if (y < STRIP.y + 6 || y > STRIP.y + STRIP.height - 6) return null;
  for (const button of BUTTONS) {
    if (x >= button.x && x < button.x + button.w) return button.id;
  }
  return null;
}

/** Which hotspot, if any, a logical point falls in (topmost last in the list wins). */
export function hotspotAt(x, y) {
  for (let index = HOTSPOTS.length - 1; index >= 0; index -= 1) {
    const hotspot = HOTSPOTS[index];
    if (x >= hotspot.x && x < hotspot.x + hotspot.w && y >= hotspot.y && y < hotspot.y + hotspot.h) return hotspot.id;
  }
  return null;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const timerLabel = cachedLabel('');
  const winScoreLabel = cachedLabel('Score ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Window pixels to logical playfield coordinates. */
  function toLogical(px, py) {
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  const fonts = new Map();
  function fontFor(size, family) {
    const key = `${size}|${family}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${family}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, family) {
    context.font = fontFor(size, family || FONT);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function wrapLines(value, maxWidth, size, family) {
    context.font = fontFor(size, family || FONT);
    const words = String(value).split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const trial = line === '' ? word : `${line} ${word}`;
      if (context.measureText(trial).width > maxWidth && line !== '') {
        lines.push(line);
        line = word;
      } else {
        line = trial;
      }
    }
    if (line !== '') lines.push(line);
    return lines;
  }

  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function triangle(x1, y1, x2, y2, x3, y3, color) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.lineTo(x3, y3);
    context.closePath();
    context.fill();
  }

  function poly(points, color) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(points[0][0], points[0][1]);
    for (let index = 1; index < points.length; index += 1) context.lineTo(points[index][0], points[index][1]);
    context.closePath();
    context.fill();
  }

  // ---- the painted scene -------------------------------------------------

  function drawSky(state) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.horizonY);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.horizonY);
    for (const star of state.stars) {
      const alpha = 0.45 + 0.4 * Math.sin(state.elapsed * 0.8 + star.twinkle);
      context.globalAlpha = alpha;
      circle(star.x, star.y, star.r, PALETTE.star);
    }
    context.globalAlpha = 1;
    // Moon, high over the cottage.
    circle(180, 92, 34, PALETTE.moonGlow);
    circle(180, 92, 26, PALETTE.moon);
    circle(172, 86, 5, '#ddd2b4');
    circle(188, 100, 4, '#ddd2b4');
    // Slow clouds catching the last light.
    context.globalAlpha = 0.5;
    ellipse(560, 120, 120, 16, '#4a3f6e');
    ellipse(640, 132, 90, 12, '#4a3f6e');
    ellipse(980, 84, 100, 13, '#4a3f6e');
    context.globalAlpha = 1;
    // The horizon's last glow.
    const glow = context.createLinearGradient(0, FIELD.horizonY - 40, 0, FIELD.horizonY);
    glow.addColorStop(0, 'rgba(232, 154, 85, 0)');
    glow.addColorStop(1, 'rgba(232, 154, 85, 0.5)');
    context.fillStyle = glow;
    context.fillRect(0, FIELD.horizonY - 40, FIELD.width, 40);
  }

  function drawSea(state) {
    const gradient = context.createLinearGradient(0, FIELD.horizonY, 0, FIELD.seaBottomY);
    gradient.addColorStop(0, PALETTE.sea);
    gradient.addColorStop(1, PALETTE.seaDeep);
    context.fillStyle = gradient;
    context.fillRect(0, FIELD.horizonY, FIELD.width, FIELD.seaBottomY - FIELD.horizonY);
    // The storm ship, running for the point: nearer as the clock runs down, always
    // in open water left of the lighthouse so it can be seen.
    const progress = 1 - state.stormLeft / 360;
    const shipX = 900 - progress * 450;
    const shipY = FIELD.horizonY + 34;
    context.globalAlpha = 0.9;
    poly([[shipX - 46, shipY], [shipX + 46, shipY], [shipX + 34, shipY + 16], [shipX - 34, shipY + 16]], '#0a1622');
    rect(shipX - 8, shipY - 52, 4, 52, '#0a1622');
    rect(shipX + 14, shipY - 40, 4, 40, '#0a1622');
    poly([[shipX - 6, shipY - 50], [shipX + 22, shipY - 50], [shipX - 6, shipY - 18]], '#d8cfc0');
    poly([[shipX + 16, shipY - 38], [shipX + 38, shipY - 38], [shipX + 16, shipY - 12]], '#c9bda6');
    context.globalAlpha = 1;
    // Wave crests, drifting.
    context.strokeStyle = PALETTE.wave;
    context.lineWidth = 2;
    for (const wave of state.waves) {
      const wx = ((wave.x + state.elapsed * wave.speed) % (FIELD.width + 80)) - 40;
      const wy = FIELD.horizonY + 12 + wave.y * (FIELD.seaBottomY - FIELD.horizonY - 24);
      context.beginPath();
      context.moveTo(wx, wy);
      context.quadraticCurveTo(wx + wave.len / 2, wy - 4, wx + wave.len, wy);
      context.stroke();
    }
    // Foam where the sea meets the cliff.
    context.strokeStyle = PALETTE.foam;
    context.globalAlpha = 0.5;
    context.beginPath();
    context.moveTo(0, FIELD.seaBottomY - 2);
    context.lineTo(FIELD.width, FIELD.seaBottomY - 2);
    context.stroke();
    context.globalAlpha = 1;
  }

  function drawGround(state) {
    const gradient = context.createLinearGradient(0, FIELD.seaBottomY, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.grass);
    gradient.addColorStop(0.35, PALETTE.grassDark);
    gradient.addColorStop(1, PALETTE.cliff);
    context.fillStyle = gradient;
    context.fillRect(0, FIELD.seaBottomY, FIELD.width, FIELD.height - FIELD.seaBottomY);
    // The worn path from the cottage door to the lighthouse.
    context.strokeStyle = PALETTE.pathEdge;
    context.lineWidth = 34;
    context.beginPath();
    context.moveTo(238, 640);
    context.quadraticCurveTo(620, 668, 1088, 636);
    context.stroke();
    context.strokeStyle = PALETTE.path;
    context.lineWidth = 26;
    context.beginPath();
    context.moveTo(238, 640);
    context.quadraticCurveTo(620, 668, 1088, 636);
    context.stroke();
    // Grass tufts, seeded by the star positions so they never move.
    context.strokeStyle = PALETTE.grass;
    context.lineWidth = 2;
    for (let index = 0; index < 26; index += 1) {
      const star = state.stars[index % state.stars.length];
      const gx = 40 + ((star.x * 7 + index * 53) % 1200);
      const gy = FIELD.seaBottomY + 18 + ((star.y * 3 + index * 29) % 110);
      context.beginPath();
      context.moveTo(gx, gy);
      context.lineTo(gx - 4, gy - 10);
      context.moveTo(gx + 3, gy);
      context.lineTo(gx + 5, gy - 12);
      context.stroke();
    }
  }

  function drawCottage(state) {
    // Chimney smoke, drifting with the clock.
    context.globalAlpha = 0.35;
    for (let puff = 0; puff < 3; puff += 1) {
      const age = (state.smoke * 0.4 + puff * 0.33) % 1;
      circle(128 + age * 26, 452 - age * 46, 6 + age * 10, '#b9b09a');
    }
    context.globalAlpha = 1;
    // Stone walls and thatch roof.
    rect(96, 500, 200, 120, PALETTE.cottageStone);
    rect(96, 500, 200, 8, PALETTE.cottageStoneDark);
    triangle(76, 500, 316, 500, 196, 428, PALETTE.thatch);
    triangle(76, 500, 316, 500, 196, 428, 'rgba(0,0,0,0)');
    context.strokeStyle = PALETTE.thatchDark;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(76, 500);
    context.lineTo(196, 428);
    context.lineTo(316, 500);
    context.stroke();
    // Stone courses.
    context.strokeStyle = PALETTE.cottageStoneDark;
    context.lineWidth = 1;
    for (let row = 0; row < 4; row += 1) {
      context.beginPath();
      context.moveTo(96, 524 + row * 24);
      context.lineTo(296, 524 + row * 24);
      context.stroke();
    }
    // Chimney.
    rect(112, 442, 26, 44, PALETTE.cottageStoneDark);
    rect(108, 436, 34, 10, PALETTE.cottageStone);
    // Lit window, glowing against the dusk.
    circle(150, 552, 26, PALETTE.windowGlow);
    rect(132, 534, 36, 36, PALETTE.windowLit);
    rect(148, 534, 4, 36, PALETTE.cottageStoneDark);
    rect(132, 550, 36, 4, PALETTE.cottageStoneDark);
    // The door Maren walks out of.
    rect(204, 500, 68, 120, PALETTE.doorWood);
    circle(258, 566, 4, PALETTE.brass);
    rect(204, 500, 68, 6, '#3f2a17');
  }

  function drawChest(state) {
    const open = state.flags.chestOpen;
    // Body.
    rect(320, 580, 96, 56, PALETTE.chestWood);
    rect(320, 580, 96, 8, '#5e3d22');
    rect(336, 580, 8, 56, PALETTE.chestIron);
    rect(392, 580, 8, 56, PALETTE.chestIron);
    if (open) {
      // Lid thrown back, cloth folded inside.
      poly([[320, 580], [336, 532], [400, 532], [416, 580]], '#5e3d22');
      poly([[344, 578], [356, 556], [384, 556], [392, 578]], PALETTE.cloth);
      rect(360, 566, 16, 10, '#b8a87e');
    } else {
      // Domed lid, locked.
      context.beginPath();
      context.ellipse(368, 580, 48, 18, 0, Math.PI, 0);
      context.fillStyle = PALETTE.chestWood;
      context.fill();
      rect(360, 566, 16, 18, PALETTE.brassDark);
      circle(368, 578, 4, PALETTE.brass);
    }
  }

  function drawTelescope() {
    // Tripod.
    context.strokeStyle = '#2e2a24';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(584, 520);
    context.lineTo(560, 636);
    context.moveTo(584, 520);
    context.lineTo(608, 636);
    context.moveTo(584, 520);
    context.lineTo(584, 636);
    context.stroke();
    // Brass tube, aimed at the ship.
    context.save();
    context.translate(584, 508);
    context.rotate(-0.5);
    rect(-58, -10, 96, 20, PALETTE.brass);
    rect(30, -13, 22, 26, PALETTE.brassDark);
    rect(-58, -10, 12, 20, PALETTE.brassDark);
    context.restore();
    circle(584, 508, 6, PALETTE.brassDark);
  }

  function drawLighthouse(state) {
    const lit = state.flags.lit;
    // The beam, sweeping when the lamp burns.
    if (lit) {
      const angle = state.beamAngle;
      const lampX = 1092;
      const lampY = 340;
      const reach = 900;
      const spread = 0.16;
      context.fillStyle = PALETTE.beam;
      context.beginPath();
      context.moveTo(lampX, lampY);
      context.lineTo(lampX + Math.cos(angle - spread) * reach, lampY + Math.sin(angle - spread) * reach);
      context.lineTo(lampX + Math.cos(angle + spread) * reach, lampY + Math.sin(angle + spread) * reach);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255, 220, 130, 0.18)';
      context.beginPath();
      context.moveTo(lampX, lampY);
      context.lineTo(lampX + Math.cos(angle + Math.PI - spread) * reach * 0.6, lampY + Math.sin(angle + Math.PI - spread) * reach * 0.6);
      context.lineTo(lampX + Math.cos(angle + Math.PI + spread) * reach * 0.6, lampY + Math.sin(angle + Math.PI + spread) * reach * 0.6);
      context.closePath();
      context.fill();
    }
    // Tapered tower, red and white bands: each entry is [bottomY, topY, colour].
    const bands = [
      [560, 512, PALETTE.towerWhite],
      [512, 464, PALETTE.towerRed],
      [464, 416, PALETTE.towerWhite],
      [416, 372, PALETTE.towerRed],
    ];
    for (const [bottom, top, color] of bands) {
      const topHalf = 20 + (560 - top) * 0.09;
      const bottomHalf = 20 + (560 - bottom) * 0.09;
      poly(
        [
          [1092 - topHalf, top],
          [1092 + topHalf, top],
          [1092 + bottomHalf, bottom],
          [1092 - bottomHalf, bottom],
        ],
        color,
      );
    }
    // Base and door.
    rect(1020, 560, 144, 20, PALETTE.towerDark);
    rect(1076, 520, 32, 40, '#3a2f28');
    // Gallery rail, the platform the lamp room stands on.
    rect(1028, 372, 128, 8, '#2e2a24');
    for (let rail = 0; rail < 8; rail += 1) rect(1034 + rail * 16, 352, 3, 20, '#2e2a24');
    // Lamp room: dark glass, or burning gold.
    if (lit) circle(1092, 340, 46, PALETTE.lampGlow);
    rect(1062, 312, 60, 56, PALETTE.lampGlass);
    if (lit) {
      rect(1066, 316, 52, 48, '#ffd678');
      rect(1088, 316, 4, 48, '#c98f2e');
    } else {
      rect(1066, 316, 52, 48, '#232838');
      rect(1088, 316, 4, 48, '#171b28');
    }
    rect(1058, 308, 68, 8, '#2e2a24');
    // Roof cap.
    triangle(1056, 308, 1128, 308, 1092, 276, PALETTE.towerRed);
    circle(1092, 272, 5, PALETTE.brass);
  }

  function drawFinn(state) {
    const x = 726;
    const y = FIELD.groundY;
    // Coat, beard, cap, net over one shoulder.
    poly([[x - 16, y], [x + 16, y], [x + 12, y - 84], [x - 12, y - 84]], PALETTE.finnCoat);
    rect(x - 18, y - 84, 36, 8, '#3a2e22');
    circle(x, y - 96, 13, PALETTE.keeperSkin);
    triangle(x - 10, y - 88, x + 10, y - 88, x, y - 66, PALETTE.finnBeard);
    ellipse(x, y - 106, 15, 6, PALETTE.finnCap);
    rect(x - 15, y - 108, 30, 5, PALETTE.finnCap);
    // Mending net in his hands.
    context.strokeStyle = '#8a7a5a';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x - 12, y - 60);
    context.lineTo(x + 24, y - 44);
    context.lineTo(x + 30, y - 62);
    context.stroke();
    if (state.flags.metFinn) {
      // Finn waves when he has given you the matches.
      context.strokeStyle = PALETTE.keeperSkin;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + 12, y - 78);
      context.lineTo(x + 26, y - 96);
      context.stroke();
    }
  }

  function drawGull(state) {
    const hop = Math.max(0, Math.sin(state.gullHop * 1.4)) * -6;
    const x = 480;
    const y = 528 + hop;
    // Fence post.
    rect(472, 528, 16, 112, '#4c4132');
    rect(468, 522, 24, 8, '#3a3126');
    // The bird itself, white against the dusk.
    ellipse(x, y, 16, 10, PALETTE.gull);
    circle(x + 12, y - 10, 7, PALETTE.gull);
    triangle(x + 18, y - 12, x + 26, y - 9, x + 18, y - 7, PALETTE.gullBeak);
    circle(x + 14, y - 12, 1.6, '#1a1a1a');
    context.strokeStyle = '#9aa4ad';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x - 12, y - 2);
    context.quadraticCurveTo(x - 2, y - 14, x + 10, y - 6);
    context.stroke();
  }

  function drawMaren(state) {
    const maren = state.maren;
    const x = maren.x;
    const y = maren.y;
    const bob = maren.walking ? Math.abs(Math.sin(maren.bob)) * 3 : 0;
    const facing = maren.facing;
    // Lantern glow in her hand.
    circle(x + facing * 20, y - 34 + bob * 0.4, 22, PALETTE.lanternGlow);
    // Cloak, reading by silhouette.
    poly(
      [
        [x - 14, y],
        [x + 14, y],
        [x + 10, y - 52 + bob],
        [x - 10, y - 52 + bob],
      ],
      PALETTE.keeperCloak,
    );
    poly(
      [
        [x - 14, y],
        [x - 4, y],
        [x - 6, y - 52 + bob],
        [x - 10, y - 52 + bob],
      ],
      PALETTE.keeperCloakDark,
    );
    // Head, hair bun, hood shadow.
    circle(x, y - 62 + bob, 10, PALETTE.keeperSkin);
    circle(x - facing * 4, y - 70 + bob, 8, PALETTE.keeperHair);
    circle(x + facing * 8, y - 68 + bob, 4, PALETTE.keeperHair);
    // Arm to the lantern.
    context.strokeStyle = PALETTE.keeperCloakDark;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x + facing * 6, y - 44 + bob);
    context.lineTo(x + facing * 20, y - 34 + bob);
    context.stroke();
    // The lantern itself.
    rect(x + facing * 16, y - 40 + bob, 9, 12, '#2e2a24');
    rect(x + facing * 17, y - 38 + bob, 7, 8, '#ffca6a');
    // Walking legs, or standing still.
    context.strokeStyle = '#1b3547';
    context.lineWidth = 5;
    const swing = maren.walking ? Math.sin(maren.bob) * 6 : 0;
    context.beginPath();
    context.moveTo(x - 4, y - 4);
    context.lineTo(x - 4 + swing, y);
    context.moveTo(x + 4, y - 4);
    context.lineTo(x + 4 - swing, y);
    context.stroke();
  }

  function drawScene(state) {
    drawSky(state);
    drawSea(state);
    drawGround(state);
    drawCottage(state);
    drawChest(state);
    drawTelescope();
    drawLighthouse(state);
    drawFinn(state);
    drawGull(state);
    drawMaren(state);
  }

  function drawHotspotGlints(state) {
    const pulse = 0.55 + 0.45 * Math.sin(state.elapsed * 2.4);
    for (const hotspot of HOTSPOTS) {
      const cx = hotspot.x + hotspot.w / 2;
      const cy = hotspot.y - 14;
      context.globalAlpha = 0.35 + 0.45 * pulse;
      context.fillStyle = PALETTE.hotGlint;
      context.beginPath();
      context.moveTo(cx, cy - 7);
      context.lineTo(cx + 5, cy);
      context.lineTo(cx, cy + 7);
      context.lineTo(cx - 5, cy);
      context.closePath();
      context.fill();
    }
    context.globalAlpha = 1;
    // Hover label: what answers back, and with what.
    if (state.hovered !== null && state.screen === SCREEN_PLAY) {
      const hotspot = HOTSPOTS.find((item) => item.id === state.hovered);
      const selected = state.inventory.selected();
      let label = hotspot === undefined ? '' : hotspot.name;
      if (selected !== null && hotspot !== undefined) label = `Use ${selected.name} on ${hotspot.name}`;
      else if (hotspot !== undefined) label = `${hotspot.verb} ${hotspot.name}`;
      if (label !== '') {
        context.font = fontFor(16, FONT_UI);
        const width = context.measureText(label).width + 20;
        const lx = Math.min(Math.max(state.hoverX - width / 2, 8), FIELD.width - width - 8);
        const ly = state.hoverY - 40;
        context.fillStyle = PALETTE.panel;
        context.fillRect(lx, ly, width, 26);
        context.strokeStyle = PALETTE.panelEdge;
        context.lineWidth = 1;
        context.strokeRect(lx, ly, width, 26);
        text(label, lx + width / 2, ly + 18, 16, PALETTE.text, 'center', FONT_UI);
      }
    }
  }

  function drawItemIcon(item, x, y, size) {
    const cx = x + size / 2;
    const cy = y + size / 2;
    if (item.id === 'key') {
      context.strokeStyle = PALETTE.brass;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(cx - 6, cy - 4, 7, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(cx, cy + 1);
      context.lineTo(cx + 14, cy + 10);
      context.moveTo(cx + 9, cy + 5);
      context.lineTo(cx + 12, cy + 1);
      context.moveTo(cx + 13, cy + 8);
      context.lineTo(cx + 16, cy + 4);
      context.stroke();
    } else if (item.id === 'oil') {
      rect(cx - 9, cy - 6, 16, 14, PALETTE.brassDark);
      poly([[cx - 9, cy - 6], [cx - 2, cy - 14], [cx + 2, cy - 14], [cx + 7, cy - 6]], PALETTE.brass);
      triangle(cx + 7, cy - 4, cx + 15, cy + 2, cx + 7, cy + 2, PALETTE.brass);
      circle(cx - 2, cy + 1, 3, '#1a1a1a');
    } else if (item.id === 'cloth') {
      poly([[cx - 12, cy - 8], [cx + 10, cy - 10], [cx + 12, cy + 8], [cx - 10, cy + 10]], PALETTE.cloth);
      context.strokeStyle = '#b8a87e';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx - 10, cy);
      context.lineTo(cx + 10, cy - 1);
      context.stroke();
    } else if (item.id === 'matches') {
      rect(cx - 10, cy - 7, 20, 14, '#7a2e22');
      rect(cx - 10, cy - 7, 20, 4, '#a33b2e');
      context.strokeStyle = '#e8dcc0';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx - 7, cy + 2);
      context.lineTo(cx + 2, cy + 2);
      context.moveTo(cx - 7, cy + 5);
      context.lineTo(cx - 1, cy + 5);
      context.stroke();
    }
  }

  function drawInventory(state) {
    rect(0, STRIP.y, FIELD.width, STRIP.height, PALETTE.inventoryBar);
    rect(0, STRIP.y, FIELD.width, 2, PALETTE.panelEdge);
    const items = state.inventory.list();
    const selected = state.inventory.selected();
    for (let index = 0; index < items.length; index += 1) {
      const slotX = STRIP.firstSlotX + index * (STRIP.slotSize + STRIP.slotGap);
      const slotY = STRIP.y + 6;
      rect(slotX, slotY, STRIP.slotSize, STRIP.slotSize, PALETTE.slot);
      context.strokeStyle = selected !== null && selected.id === items[index].id ? PALETTE.slotSelected : PALETTE.slotEdge;
      context.lineWidth = selected !== null && selected.id === items[index].id ? 3 : 1;
      context.strokeRect(slotX, slotY, STRIP.slotSize, STRIP.slotSize);
      drawItemIcon(items[index], slotX + 4, slotY + 4, STRIP.slotSize - 8);
      text(String(index + 1), slotX + 5, slotY + 13, 10, PALETTE.muted, 'left', FONT_UI);
    }
    const selectedItem = state.inventory.selected();
    if (selectedItem !== null) {
      text(`Using: ${selectedItem.name} — click something, or right-click to put it away`, 260, STRIP.y + 34, 16, PALETTE.accent, 'left', FONT_UI);
    } else {
      text('Click a hotspot to walk there. Click an item, then a hotspot, to use it.', 260, STRIP.y + 34, 15, PALETTE.muted, 'left', FONT_UI);
    }
    for (const button of BUTTONS) {
      const by = STRIP.y + 6;
      rect(button.x, by, button.w, STRIP.slotSize, state.hoveredButton === button.id ? '#3d3830' : PALETTE.button);
      context.strokeStyle = PALETTE.buttonEdge;
      context.lineWidth = 1;
      context.strokeRect(button.x, by, button.w, STRIP.slotSize);
      const label = button.id === BUTTON_SOUND ? (state.muted ? 'Muted' : 'Sound') : button.label;
      text(label, button.x + button.w / 2, by + 28, 15, PALETTE.text, 'center', FONT_UI);
    }
  }

  function drawHud(state) {
    const minutes = Math.floor(state.stormLeft / 60);
    const seconds = Math.floor(state.stormLeft % 60);
    const danger = state.stormLeft < 90 && !state.flags.lit;
    text('The Lighthouse Keeper\u2019s Last Light', 24, 30, 20, PALETTE.text, 'left');
    text(
      state.flags.lit ? 'The light is lit' : `The storm ship rounds the point in ${minutes}:${String(seconds).padStart(2, '0')}`,
      FIELD.width / 2,
      30,
      20,
      danger ? PALETTE.danger : PALETTE.accent,
      'center',
    );
    text(scoreLabel(state.score), FIELD.width - 24, 30, 20, PALETTE.text, 'right');
  }

  function drawDialogue(state) {
    const dialogue = state.dialogue;
    if (!dialogue.active) return;
    const box = DIALOGUE_BOX;
    context.fillStyle = PALETTE.panel;
    context.fillRect(box.x, box.y, box.w, box.h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(box.x, box.y, box.w, box.h);
    text(dialogue.speaker, box.x + 24, box.y + 32, 19, PALETTE.accent, 'left');
    const lines = wrapLines(dialogue.text, box.w - 48, 19);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], box.x + 24, box.y + 62 + index * 26, 19, PALETTE.text, 'left');
    }
    const more = dialogue.index + 1 < dialogue.lines.length;
    text(more ? 'Click or press Space to continue \u25B8' : 'Click or press Space \u25B8', box.x + box.w - 24, box.y + box.h - 14, 14, PALETTE.muted, 'right', FONT_UI);
  }

  function drawMessage(state) {
    if (state.messageTimer <= 0 || state.message === '' || state.dialogue.active) return;
    context.font = fontFor(18, FONT);
    const width = context.measureText(state.message).width + 28;
    const x = (FIELD.width - width) / 2;
    const y = 500;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, 34);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x, y, width, 34);
    text(state.message, FIELD.width / 2, y + 23, 18, PALETTE.text, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 170 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(8, 10, 22, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 64, 40, PALETTE.accent, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 112 + index * 30, 20, PALETTE.text, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 17, PALETTE.muted, 'center', FONT_UI);
  }

  const TITLE_LINES = [
    'Dusk on the headland. The lamp is dark, and a storm ship',
    'is running for the point. Oil the gears, polish the lens,',
    'strike a match — and light the last light before she arrives.',
  ];
  const HELP_LINES = [
    'Click a hotspot to walk there — the cottage, the chest,',
    'the gull, the telescope, old Finn, the lighthouse.',
    'Click an inventory item, then a hotspot, to use it.',
    'Keys: 1-4 select items, Tab cycles hotspots, Space continues',
    'dialogue, P pauses, M mutes, R restarts, H shows this help.',
  ];

  /** Paint one frame: the scene, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.textBaseline = 'alphabetic';
    drawScene(state);
    if (screen === 'title') {
      drawPanel('The Lighthouse Keeper\u2019s Last Light', TITLE_LINES, best > 0 ? `Best score ${best} — press Space or click to begin` : 'Press Space or click to begin');
      return;
    }
    drawHud(state);
    drawHotspotGlints(state);
    drawDialogue(state);
    drawMessage(state);
    drawInventory(state);
    if (screen === 'paused') {
      drawPanel('Paused', ['The storm ship waits for no one — but the game will.'], 'Press P or click to resume');
    } else if (screen === 'help') {
      drawPanel('How to play', HELP_LINES, 'Press H or click to return');
    } else if (screen === 'won') {
      const minutes = Math.floor(state.wonAt / 60);
      const seconds = Math.floor(state.wonAt % 60);
      drawPanel('The Light Is Lit', [
        `The beam sweeps out over the sea, and the storm ship turns for it.`,
        `Maren kept the light — her father would have stood just here.`,
        `Time ${minutes}:${String(seconds).padStart(2, '0')}  \u00B7  ${winScoreLabel(finalScoreOf(state))}`,
      ], 'Press Space or click to play again');
    } else if (screen === 'lost') {
      drawPanel('The Light Went Dark', [
        'The storm ship rounded the point with no light to steer by.',
        'She struck the rocks below the headland. The lamp must be lit sooner.',
      ], 'Press Space or click to try again');
    }
  }

  function finalScoreOf(state) {
    // Duplicated from world.js on purpose: the renderer never imports the world.
    if (state.wonAt === null) return state.score;
    const bonus = Math.max(0, 600 - Math.floor(state.wonAt) * 2);
    return state.score + bonus;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical, resize };
}
