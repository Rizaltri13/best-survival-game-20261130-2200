// Bunyi sintetis WebAudio — tanpa file suara, tanpa jaringan. Setiap efek
// adalah osilator + noise pendek yang dibentuk amplopnya sendiri. AudioContext
// dibuat malas saat interaksi pertama (aturan autoplay browser).

export function createAudio() {
  let ctx = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone({ freq, freqEnd, type, dur, vol, delay }) {
    if (muted) return;
    const c = ensure();
    if (!c || !master) return;
    const t0 = c.currentTime + (delay ?? 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol ?? 0.2, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise({ dur, vol, delay, filterFreq, type }) {
    if (muted) return;
    const c = ensure();
    if (!c || !master) return;
    const t0 = c.currentTime + (delay ?? 0);
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = type ?? 'lowpass';
    filter.frequency.value = filterFreq ?? 1200;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol ?? 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    chop() { noise({ dur: 0.09, vol: 0.35, filterFreq: 900 }); tone({ freq: 180, freqEnd: 70, type: 'triangle', dur: 0.1, vol: 0.25 }); },
    pickup() { tone({ freq: 660, freqEnd: 990, type: 'sine', dur: 0.12, vol: 0.18 }); },
    craft() { tone({ freq: 523, dur: 0.1, vol: 0.2 }); tone({ freq: 784, dur: 0.16, vol: 0.2, delay: 0.09 }); },
    eat() { tone({ freq: 300, freqEnd: 180, type: 'triangle', dur: 0.12, vol: 0.22 }); tone({ freq: 420, freqEnd: 240, type: 'triangle', dur: 0.1, vol: 0.16, delay: 0.1 }); },
    hurt() { tone({ freq: 140, freqEnd: 55, type: 'sawtooth', dur: 0.3, vol: 0.3 }); noise({ dur: 0.2, vol: 0.2, filterFreq: 500 }); },
    growl() { tone({ freq: 72, freqEnd: 48, type: 'sawtooth', dur: 0.9, vol: 0.28 }); tone({ freq: 96, freqEnd: 60, type: 'square', dur: 0.7, vol: 0.12, delay: 0.1 }); },
    fire() { noise({ dur: 0.4, vol: 0.12, filterFreq: 2400, type: 'bandpass' }); tone({ freq: 392, dur: 0.14, vol: 0.16, delay: 0.05 }); },
    day() { tone({ freq: 523, dur: 0.14, vol: 0.18 }); tone({ freq: 659, dur: 0.14, vol: 0.18, delay: 0.12 }); tone({ freq: 784, dur: 0.22, vol: 0.18, delay: 0.24 }); },
    night() { tone({ freq: 220, freqEnd: 110, type: 'triangle', dur: 0.5, vol: 0.22 }); tone({ freq: 165, dur: 0.5, vol: 0.14, delay: 0.15 }); },
    trap() { noise({ dur: 0.12, vol: 0.3, filterFreq: 1800, type: 'highpass' }); tone({ freq: 880, freqEnd: 440, type: 'square', dur: 0.16, vol: 0.14, delay: 0.05 }); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.22, vol: 0.2, delay: i * 0.13 })); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.26, vol: 0.2, delay: i * 0.16 })); },
    click() { tone({ freq: 880, dur: 0.05, vol: 0.12 }); },
  };
}
