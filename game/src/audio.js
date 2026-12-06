// Sound, synthesized live with WebAudio — no files, no network. A click blip for the
// pointer, a soft tick for each walking step, a chime when something is picked up, a
// low foghorn when the storm ship draws near, and a small arpeggio when the lamp is
// lit. Everything is guarded: no AudioContext exists until the first gesture, and a
// browser without WebAudio simply plays silent.

export function createAudio() {
  let context = null;
  let muted = false;
  let hornAt = 0;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(frequency, seconds, type, gainValue, when) {
    const audio = ensure();
    if (audio === null || muted) return;
    try {
      if (audio.state === 'suspended') void audio.resume();
      const start = audio.currentTime + (when || 0);
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + seconds + 0.05);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  function click() {
    tone(660, 0.07, 'triangle', 0.12);
  }

  function step() {
    tone(190, 0.05, 'sine', 0.05);
  }

  function pickup() {
    tone(523, 0.12, 'triangle', 0.14);
    tone(784, 0.18, 'triangle', 0.12, 0.08);
  }

  function puzzle() {
    tone(392, 0.12, 'triangle', 0.14);
    tone(523, 0.12, 'triangle', 0.14, 0.09);
    tone(659, 0.2, 'triangle', 0.14, 0.18);
  }

  function denied() {
    tone(220, 0.12, 'sawtooth', 0.05);
  }

  function win() {
    const notes = [523, 659, 784, 1047];
    for (let index = 0; index < notes.length; index += 1) {
      tone(notes[index], 0.35, 'triangle', 0.14, index * 0.13);
    }
  }

  /** The storm ship's foghorn: low, long, and only once every forty seconds. */
  function horn(elapsed) {
    if (elapsed - hornAt < 40) return;
    hornAt = elapsed;
    tone(98, 1.6, 'sawtooth', 0.05);
    tone(147, 1.6, 'sawtooth', 0.04, 0.05);
  }

  function setMuted(value) {
    muted = value;
  }

  function isMuted() {
    return muted;
  }

  /** Create the context on a real gesture, so browsers allow sound afterwards. */
  function unlock() {
    ensure();
  }

  return { click, step, pickup, puzzle, denied, win, horn, setMuted, isMuted, unlock };
}
