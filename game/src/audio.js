// Synthesised sound: every effect is built with WebAudio, no audio files.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicGain = null;
  let musicLevel = 0.5;
  let musicTimer = null;
  let musicStep = 0;
  let musicNextTime = 0;

  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    if (ctx && !musicGain) {
      musicGain = ctx.createGain();
      musicGain.gain.value = muted ? 0 : musicLevel;
      musicGain.connect(ctx.destination);
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo, when, dest) {
    const ac = ensure();
    if (!ac) return;
    if (muted && !dest) return;
    const start = when || ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain).connect(dest || ac.destination);
    osc.start(start);
    osc.stop(start + dur);
  }

  // Music: 100 BPM, 8th note 0.30 s, two-bar 32-step C major pentatonic loop.
  const MELODY = [659.25, 783.99, 880, 783.99, 659.25, 587.33, 523.25, 0, 659.25, 783.99, 880, 1046.5, 880, 783.99, 659.25, 0, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 587.33, 0, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 0];
  const BASS = [261.63, 261.63, 392, 392, 440, 440, 392, 261.63];
  const STEP_DUR = 0.3;

  function scheduleStep(step, when) {
    const m = MELODY[step % 32];
    if (m) tone(m, 0.26, 'triangle', 0.07, undefined, when, musicGain);
    if (step % 4 === 0) tone(BASS[(step / 4) % 8], 0.26, 'sine', 0.09, undefined, when, musicGain);
  }

  function startMusic() {
    const ac = ensure();
    if (!ac || musicTimer) return;
    musicStep = 0;
    musicNextTime = ac.currentTime + 0.1;
    musicTimer = setInterval(() => {
      const ac2 = ensure();
      if (!ac2) return;
      while (musicNextTime < ac2.currentTime + 0.25) {
        scheduleStep(musicStep, musicNextTime);
        musicStep = (musicStep + 1) % 32;
        musicNextTime += STEP_DUR;
      }
    }, 100);
  }

  function noise(dur, vol) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(gain).connect(ac.destination);
    src.start();
  }

  return {
    unlock() { ensure(); startMusic(); },
    setMuted(m) { muted = m; if (musicGain) musicGain.gain.value = m ? 0 : musicLevel; },
    setMusicLevel(v) { musicLevel = v; if (musicGain && !muted) musicGain.gain.value = v; },
    stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } },
    jump() { tone(280, 0.18, 'sine', 0.22, 620); },
    warn() { tone(660, 0.08, 'square', 0.14); setTimeout(() => tone(880, 0.08, 'square', 0.14), 90); },
    corn() { tone(880, 0.09, 'triangle', 0.2, 1320); setTimeout(() => tone(1320, 0.1, 'triangle', 0.16, 1760), 70); },
    feather() { tone(520, 0.3, 'sine', 0.18, 1040); },
    shield() { tone(392, 0.16, 'triangle', 0.2, 523); setTimeout(() => tone(523, 0.2, 'triangle', 0.18, 784), 90); },
    hit() { noise(0.25, 0.35); tone(160, 0.25, 'sawtooth', 0.22, 60); },
    dodge() { tone(1200, 0.07, 'sine', 0.12, 1800); },
    gobble() { tone(220, 0.1, 'square', 0.14, 180); setTimeout(() => tone(260, 0.1, 'square', 0.14, 190), 110); },
    zone() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.2), i * 110)); },
    caught() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sawtooth', 0.2), i * 160)); },
    escaped() { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.22), i * 130)); },
  };
}
