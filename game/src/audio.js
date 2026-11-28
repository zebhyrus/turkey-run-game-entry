// Sound: SFX are synthesised with WebAudio; the music loop is a real
// recorded track vendored in game/assets/music.mp3 (no network at runtime).
export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicGain = null;
  let musicLevel = 0.5;
  let musicBuf = null;      // decoded AudioBuffer for the vendored track
  let musicSrc = null;      // live looping BufferSource, null when stopped
  let musicWanted = false;  // start requested before the buffer was ready
  let musicLoading = null;  // promise resolving when the track is decoded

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

  // Music: "Nano Hoedown" by Kevin MacLeod, CC BY 3.0, found on Openverse
  // (see README.md for the attribution) and vendored as
  // game/assets/music.mp3 — no CDN, no network while the game runs.
  // Fetched and decoded eagerly at load so it is ready by the first
  // gesture; playback itself starts only in unlock(), after the player's
  // first gesture, per the autoplay policy. Loops forever; M mutes it
  // together with the SFX through musicGain, exactly as before.
  function loadMusic() {
    if (musicLoading) return musicLoading;
    musicLoading = fetch('./assets/music.mp3')
      .then((r) => { if (!r.ok) throw new Error(`music HTTP ${r.status}`); return r.arrayBuffer(); })
      .then((buf) => ensure().decodeAudioData(buf))
      .then((decoded) => { musicBuf = decoded; })
      .catch((err) => { console.warn('[music] vendored track failed to load:', err); });
    return musicLoading;
  }
  loadMusic();

  function startMusic() {
    const ac = ensure();
    if (!ac || musicSrc) return;
    if (!musicBuf) {
      // Not decoded yet (slow load): start as soon as it is ready.
      musicWanted = true;
      loadMusic().then(() => { if (musicWanted && !musicSrc) startMusic(); });
      return;
    }
    musicWanted = false;
    const src = ac.createBufferSource();
    src.buffer = musicBuf;
    src.loop = true;
    src.connect(musicGain);
    src.start();
    musicSrc = src;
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
    stopMusic() { musicWanted = false; if (musicSrc) { try { musicSrc.stop(); } catch { /* already stopped */ } musicSrc.disconnect(); musicSrc = null; } },
    musicStatus() { return { loaded: !!musicBuf, duration: musicBuf ? musicBuf.duration : 0, playing: !!musicSrc, wanted: musicWanted }; },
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
