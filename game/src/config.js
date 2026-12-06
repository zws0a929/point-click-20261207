// Every tuning number, colour and layout constant in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. Dusk on the headland: indigo sky, a burnt-orange horizon,
// dark sea, and the one light that matters — the lamp room, still dark.

export const FIELD = { width: 1280, height: 720, horizonY: 400, seaBottomY: 512, groundY: 648 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How fast Maren walks the headland path, in logical pixels per second. */
export const WALK_SPEED = 170;

/** Seconds until the storm ship rounds the point. The lamp must be lit by then. */
export const STORM_SECONDS = 360;

/** Score for each story step, and the win bonus the clock leaves behind. */
export const SCORE = { puzzleStep: 10, firstLook: 5, firstTalk: 2, winBase: 600, winPerSecond: 2 };

export const PALETTE = {
  backdrop: '#0d1226',
  skyTop: '#141a38',
  skyMid: '#3a2f5e',
  skyLow: '#c96f3f',
  horizonGlow: '#e89a55',
  star: '#dfe6ff',
  moon: '#f4ead2',
  moonGlow: 'rgba(244, 234, 210, 0.25)',
  sea: '#16324a',
  seaDeep: '#0e2233',
  wave: '#3f6d8c',
  foam: '#cfe3ee',
  cliff: '#2c2a26',
  grass: '#3d4a2e',
  grassDark: '#2c3620',
  path: '#6b5b45',
  pathEdge: '#4c4132',
  cottageStone: '#8d8578',
  cottageStoneDark: '#6f685c',
  thatch: '#a67c3d',
  thatchDark: '#7d5c2c',
  doorWood: '#5a3d24',
  windowLit: '#ffca6a',
  windowGlow: 'rgba(255, 202, 106, 0.35)',
  chestWood: '#7a5230',
  chestIron: '#3c3a38',
  cloth: '#d8cdb4',
  brass: '#d9a441',
  brassDark: '#8f6a24',
  towerWhite: '#e8e2d4',
  towerRed: '#a33b2e',
  towerDark: '#5c5348',
  lampGlass: '#2a2f45',
  lampGlow: 'rgba(255, 214, 120, 0.55)',
  beam: 'rgba(255, 220, 130, 0.28)',
  keeperCloak: '#274b63',
  keeperCloakDark: '#1b3547',
  keeperSkin: '#e8b98d',
  keeperHair: '#5e4632',
  lanternGlow: 'rgba(255, 190, 90, 0.4)',
  finnCoat: '#4a3b2c',
  finnBeard: '#cfc4ae',
  finnCap: '#2e2a24',
  gull: '#eef1f4',
  gullBeak: '#e8a33d',
  hotGlint: '#ffd97a',
  panel: 'rgba(16, 20, 38, 0.92)',
  panelEdge: '#6b5b45',
  text: '#f2ead8',
  muted: '#b9b09a',
  accent: '#ffd97a',
  danger: '#e5534b',
  inventoryBar: '#241f18',
  slot: '#33291d',
  slotEdge: '#6b5b45',
  slotSelected: '#ffd97a',
  button: '#2c2a26',
  buttonEdge: '#6b5b45',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lighthouse-keepers-last-light.best';

/** The headland's hotspots, in the order Tab cycles them. walkX is where Maren stops. */
export const HOTSPOTS = [
  { id: 'door', name: 'Cottage door', kind: 'place', x: 196, y: 470, w: 84, h: 150, walkX: 238, verb: 'Look' },
  { id: 'chest', name: 'Old sea chest', kind: 'object', x: 316, y: 556, w: 104, h: 84, walkX: 368, verb: 'Open' },
  { id: 'gull', name: 'The gull', kind: 'npc', x: 452, y: 470, w: 56, h: 80, walkX: 480, verb: 'Talk' },
  { id: 'telescope', name: 'Brass telescope', kind: 'object', x: 540, y: 452, w: 88, h: 188, walkX: 584, verb: 'Look' },
  { id: 'finn', name: 'Old Finn', kind: 'npc', x: 690, y: 486, w: 72, h: 154, walkX: 726, verb: 'Talk' },
  { id: 'lamp', name: 'Lighthouse lamp room', kind: 'place', x: 1016, y: 96, w: 148, h: 464, walkX: 1088, verb: 'Climb' },
];
