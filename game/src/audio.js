// Synthesized sound: every effect is an oscillator through a gain envelope, so the game
// ships no audio files. The context is created on the first user gesture (browsers block
// audio before one); in screenshot mode it is never created at all.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext ?? window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  /** Call from a user gesture so the context is allowed to start. */
  function unlock() {
    ensure();
  }

  function tone(freqStart, freqEnd, seconds, type, volume) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  return {
    unlock,
    toggleMuted() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** A pickup blip that climbs with the combo multiplier. */
    pickup(combo) {
      const base = 620 + Math.min(combo, 5) * 70;
      tone(base, base * 1.5, 0.12, 'sine', 0.16);
    },
    /** A dull thud for a hull hit. */
    hit() {
      tone(150, 55, 0.28, 'sawtooth', 0.22);
    },
    /** A two-note chime when a new wave begins. */
    wave() {
      tone(520, 520, 0.1, 'triangle', 0.14);
      setTimeout(() => tone(780, 780, 0.14, 'triangle', 0.14), 110);
    },
    /** A slow fall for game over. */
    gameOver() {
      tone(220, 48, 0.9, 'triangle', 0.2);
    },
  };
}
