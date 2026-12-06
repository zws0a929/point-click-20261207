// Every spoken line in the game, and the memory that makes Finn an NPC who remembers
// what you did. Dialogue is data: a speaker and a list of lines, picked by the flags
// the world has set so far. Maren narrates what she sees; Finn answers differently
// once you have met him, opened the chest, or oiled the lamp; the gull only ever
// remembers whether you have fed it attention.

export const SPEAKER_MAREN = 'Maren';
export const SPEAKER_FINN = 'Old Finn';
export const SPEAKER_GULL = 'The gull';

/** Maren's opening line, spoken when the game starts. */
export const OPENING_LINES = [
  { speaker: SPEAKER_MAREN, text: 'The lamp has been dark since the storm took the wick. The ship rounds the point before nightfall — I have to light it.' },
];

/** What Maren says when she looks at each hotspot. `first` is spoken once; `again` after. */
export const LOOK_LINES = {
  door: {
    first: 'My cottage. Warm, dry, and no use to anyone tonight — the lamp is the only thing that matters.',
    again: 'The cottage will keep. The lamp will not light itself.',
  },
  chest: {
    first: 'Father\u2019s old sea chest. Locked since the winter he died. The brass key on my belt should fit it.',
    again: 'The chest waits, locked, until the key turns.',
  },
  telescope: {
    first: 'Through the glass: the storm ship, sails reefed, running for the point. She needs the light, and soon.',
    again: 'The ship is closer now. I can see her running lights through the glass.',
  },
  lamp: {
    first: 'The lamp room, dark above me. The gears grind dry, the lens is salt-blind, and there is no flame at all.',
    again: 'Oil the gears, polish the lens, then strike a match. In that order, or not at all.',
  },
  finn: {
    first: 'Old Finn, mending his nets as if the sea had never taken a ship. He has watched this light for fifty years.',
    again: 'Finn again. He knows this coast the way I know my own kitchen.',
  },
  gull: {
    first: 'A gull on the fence post, watching me work. It has the look of a bird that knows where the shiny things are.',
    again: 'The gull watches. It has seen every keeper before me fail or succeed, and it keeps its opinions.',
  },
};

/**
 * Finn's talk. He remembers: the first meeting, the chest once it is open, the lamp
 * once it is oiled, and he never offers the matches twice.
 */
export function finnLines(flags) {
  if (!flags.metFinn) {
    return [
      { speaker: SPEAKER_FINN, text: 'Maren. Your father kept this light forty winters, girl. Forty. Don\u2019t be the keeper who lets it go dark.' },
      { speaker: SPEAKER_MAREN, text: 'The gears are dry and the lens is blind, Finn. I need more than a scolding.' },
      { speaker: SPEAKER_FINN, text: 'Then take my matches — dry ones, in the oilskin pouch. Mind the wind on the gallery. And oil those gears before you strike anything.' },
      { speaker: SPEAKER_MAREN, text: 'Thank you, Finn. I\u2019ll remember this.' },
    ];
  }
  if (flags.lit) {
    return [{ speaker: SPEAKER_FINN, text: 'There she burns! Your father would have stood just where you stand, Maren.' }];
  }
  if (flags.oiled && flags.polished) {
    return [
      { speaker: SPEAKER_FINN, text: 'Gears oiled and the lens shining? Then strike the match, girl — the ship is nearly on the point!' },
      { speaker: SPEAKER_MAREN, text: 'I\u2019m going up now, Finn. Keep the gull off the gallery.' },
    ];
  }
  if (flags.oiled) {
    return [
      { speaker: SPEAKER_FINN, text: 'The gears turn smooth now, do they? Good. Polish that lens till you can see your own face in it, then strike the match.' },
      { speaker: SPEAKER_MAREN, text: 'The cloth from father\u2019s chest should do it.' },
    ];
  }
  if (flags.chestOpen) {
    return [
      { speaker: SPEAKER_FINN, text: 'So you opened your father\u2019s chest. He kept his lens cloth in there, and a note, if I recall. Read it twice.' },
      { speaker: SPEAKER_MAREN, text: 'The note says: oil first, polish second, flame last. I won\u2019t forget it.' },
    ];
  }
  return [
    { speaker: SPEAKER_FINN, text: 'The chest, girl. Your father\u2019s chest by the cottage door. What\u2019s inside it is what you need — and you\u2019ve the key on your belt.' },
    { speaker: SPEAKER_MAREN, text: 'I\u2019d forgotten the chest entirely. Thank you, Finn.' },
  ];
}

/** The gull's talk: three squawks, each one remembering how many times you have asked. */
export function gullLines(visits) {
  if (visits <= 1) {
    return [
      { speaker: SPEAKER_GULL, text: 'Kree! Kree! (It eyes your brass key, then the chest, then you — in that order.)' },
      { speaker: SPEAKER_MAREN, text: 'Yes, yes. The chest. Even the gull knows.' },
    ];
  }
  if (visits === 2) {
    return [
      { speaker: SPEAKER_GULL, text: 'Kree! (It hops closer and pecks at the oil can, as if to say: that, up the tower, soon.)' },
      { speaker: SPEAKER_MAREN, text: 'Oil the gears. I know. Everyone on this headland knows except me, apparently.' },
    ];
  }
  return [
    { speaker: SPEAKER_GULL, text: 'Kree. (It settles, satisfied, and watches the lamp room — waiting, like all of us, for the light.)' },
  ];
}

/** Maren's line when the chest opens and the lens cloth is found. */
export const CHEST_OPEN_LINES = [
  { speaker: SPEAKER_MAREN, text: 'The key turns! Inside: father\u2019s lens cloth, folded neat as the day he put it away — and a note in his hand.' },
  { speaker: SPEAKER_MAREN, text: '\u201COil first, polish second, flame last.\u201D I\u2019ll do it exactly so.' },
];

/** Feedback when an item is used on the wrong thing, or the lamp is not ready. */
export function useFeedback(itemId, hotspotId, flags) {
  if (hotspotId === 'lamp') {
    if (itemId === 'oil' && flags.oiled) return 'The gears are already oiled — they turn like water now.';
    if (itemId === 'cloth' && flags.polished) return 'The lens already shines. I can see my own face in it.';
    if (itemId === 'matches' && !flags.oiled) return 'Not yet — the gears are dry as bone. Oil them first, or the flame will catch on nothing but rust.';
    if (itemId === 'matches' && !flags.polished) return 'Not yet — the lens is still salt-blind. Polish it first, or the light will scatter like fog.';
    if (itemId === 'matches') return 'The gears are oiled, the lens is polished. Strike the match — light the lamp!';
    if (itemId === 'key') return 'The lamp room has no lock. It has a dark wick, dry gears and a blind lens.';
    return 'That will not light the lamp.';
  }
  if (hotspotId === 'chest') {
    if (itemId === 'key' && flags.chestOpen) return 'The chest stands open already.';
    if (itemId === 'key') return 'The key fits. Turn it —';
    return 'The chest needs the brass key, nothing else.';
  }
  if (hotspotId === 'telescope') {
    if (itemId === 'oil') return 'The telescope turns fine already. Save the oil for the lamp gears.';
    if (itemId === 'cloth') return 'I wipe the telescope glass. The ship stands out clearer — she is running out of time.';
    return 'The telescope only wants looking through.';
  }
  if (hotspotId === 'finn') return 'Finn waves the offer off. \u201CKeep it for the lamp, girl.\u201D';
  if (hotspotId === 'gull') return 'The gull pecks at it once, decides it is not food, and goes back to judging me.';
  if (hotspotId === 'door') return 'The cottage door needs nothing. The lamp room is where the work is.';
  return 'Nothing happens.';
}

/** One-liners Maren says when a puzzle step lands. */
export const STEP_LINES = {
  oiled: 'Oil on the gears — they turn smooth as water now.',
  polished: 'The lens shines. I can see the whole bay in it.',
  lit: 'The wick catches! The light is lit — the beam sweeps out over the sea!',
};
