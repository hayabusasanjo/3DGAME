// SoundEffects.js - Pure Web Audio API Sound Synthesizer
// Provides 100% reliable, zero-asset-dependency anime RPG sound effects.
// No external MP3 downloads required; works seamlessly offline and online.

class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // 1. Weapon Slash / Attack Swoosh
  playAttack(style = 'slash') {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    if (style === 'spell') {
      // Magic cast whistle & shimmer
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, t);
      osc.frequency.exponentialRampToValueAtTime(1150, t + 0.18);

      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    } else {
      // Crisp blade slice whoosh (Filtered noise burst + pitch sweep)
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.exponentialRampToValueAtTime(90, t + 0.16);

      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  }

  playSwordSlash() {
    this.playAttack('slash');
  }

  playCoin() {
    this.playLoot();
  }

  // 2. Punch / Monster Hit Impact
  playHit(isCrit = false) {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = isCrit ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isCrit ? 260 : 180, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.14);

    gain.gain.setValueAtTime(isCrit ? 0.35 : 0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  // 3. Cute Slime Wobble / Bounce Squish
  playSlimeSquish() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.12);

    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  // 4. Monster Death / Dissolve Chime
  playMonsterDeath() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880]; // A major sparkle

    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = t + idx * 0.05;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  // 5. Loot Pickup Coin Chime
  playLoot() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [659.25, 987.77]; // E5 -> B5 pleasant ring

    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = t + idx * 0.06;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.26);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.28);
    });
  }

  // 6. Level Up Victorious Fanfare!
  playLevelUp() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // C4 - E4 - G4 - C5 - E5 triumphant fanfare
    const fanfare = [
      { f: 523.25, d: 0.12 },
      { f: 659.25, d: 0.12 },
      { f: 783.99, d: 0.14 },
      { f: 1046.50, d: 0.35 }
    ];

    let current = t;
    fanfare.forEach(note => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.f, current);
      gain.gain.setValueAtTime(0.28, current);
      gain.gain.exponentialRampToValueAtTime(0.001, current + note.d);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(current);
      osc.stop(current + note.d + 0.05);

      current += note.d * 0.85;
    });
  }

  // 7. Player Hurt Impact
  playPlayerHurt() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.2);

    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  // 8. Thunder Strike (Lightning bolt crash)
  playThunder() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(800, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.35);

    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.45);
  }

  // 9. Frost Nova (Freezing ice crystals)
  playFrostNova() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freqs = [587.33, 880, 1174.66, 1760]; // D5, A5, D6, A6 glass chime

    freqs.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = t + idx * 0.04;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.35);
    });
  }

  // 10. Shield Bash / Heavy Stun
  playShieldBash() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(80, t + 0.18);

    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  // 11. Berserker Warcry
  playWarcry() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.linearRampToValueAtTime(220, t + 0.35);

    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  // 12. Blacksmith Anvil Clang (Weapon Forge Strike)
  playForgeHammer() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // Metallic ping + resonant ringing sustain
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, t);
    osc.frequency.exponentialRampToValueAtTime(740, t + 0.4);

    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.55);
  }

  // 13. Mount Gallop Hoofbeat
  playMountGallop() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(50, t + 0.08);

    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  // 14. Teleport Waystone Warp
  playWarp() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(1320, t + 0.45);

    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.28, t + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.55);
  }

  // 15. Equip Armor / Weapon Sound
  playEquipItem() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(980, t + 0.12);

    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  // 16. Ancient Golem Ground Slam
  playGolemSlam() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.45);

    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.52);
  }

  // ==========================================
  // LAYERED MULTI-VOICE ANIME RPG BGM ENGINE
  // ==========================================
  initBGM() {
    if (this.bgmTimer) return;
    this.bgmVolume = 0.25;
    this.currentTrack = 'town';
    this.isBgmPlaying = false;
    this.stepIndex = 0;

    // Lead melody + warm bass root per Fantasy Biome
    this.bgmPatterns = {
      town: {
        melody: [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 392.00],
        bass: [130.81, 130.81, 164.81, 164.81, 174.61, 174.61, 196.00, 196.00],
        wave: 'triangle', tempo: 460
      },
      plains: {
        melody: [440.00, 523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 392.00],
        bass: [110.00, 110.00, 130.81, 130.81, 146.83, 146.83, 164.81, 164.81],
        wave: 'triangle', tempo: 400
      },
      dungeon: {
        melody: [293.66, 349.23, 440.00, 554.37, 440.00, 349.23, 293.66, 220.00],
        bass: [73.42, 73.42, 87.31, 87.31, 98.00, 98.00, 110.00, 110.00],
        wave: 'sine', tempo: 480
      },
      boss: {
        melody: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33],
        bass: [55.00, 55.00, 65.41, 65.41, 73.42, 73.42, 82.41, 82.41],
        wave: 'sawtooth', tempo: 300
      }
    };
  }

  playBGM(track = 'town') {
    this.init();
    this.initBGM();
    this.currentTrack = track;
    if (this.isBgmPlaying) return;
    this.isBgmPlaying = true;

    const tick = () => {
      if (!this.isBgmPlaying) return;
      const tr = this.bgmPatterns[this.currentTrack] || this.bgmPatterns.town;
      if (this.ctx && this.bgmVolume > 0.01) {
        const i = this.stepIndex % tr.melody.length;
        this.stepIndex++;
        const t = this.ctx.currentTime;

        // Soft filtered melody voice
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = tr.wave;
        osc.frequency.setValueAtTime(tr.melody[i], t);
        gain.gain.setValueAtTime(this.bgmVolume * 0.22, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + (tr.tempo / 1000) * 0.9);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + (tr.tempo / 1000));

        // Warm sub-octave bass chord pulse every 2 beats
        if (i % 2 === 0) {
          const bass = this.ctx.createOscillator();
          const bGain = this.ctx.createGain();
          bass.type = 'sine';
          bass.frequency.setValueAtTime(tr.bass[i], t);
          bGain.gain.setValueAtTime(this.bgmVolume * 0.28, t);
          bGain.gain.exponentialRampToValueAtTime(0.001, t + (tr.tempo / 1000) * 1.8);
          bass.connect(bGain);
          bGain.connect(this.ctx.destination);
          bass.start(t);
          bass.stop(t + (tr.tempo / 1000) * 1.9);
        }
      }
      this.bgmTimer = setTimeout(tick, tr.tempo);
    };
    tick();
  }

  // Food & Beverage Eating Sound
  playEat() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 0.09, 0.18].forEach((delay, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320 + idx * 80, t + delay);
      gain.gain.setValueAtTime(0.2, t + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + delay);
      osc.stop(t + delay + 0.09);
    });
  }

  // Cozy Harp Rest Chime for Sleeping in Bed
  playRestHarp() {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.50];
    notes.forEach((freq, idx) => {
      const time = t + idx * 0.16;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(0.22, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.6);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(time);
      osc.stop(time + 0.65);
    });
  }

  setBGMTrack(track) {
    if (this.currentTrack !== track) {
      this.currentTrack = track;
      this.stepIndex = 0;
    }
  }

  setBGMVolume(vol) {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
  }

  stopBGM() {
    this.isBgmPlaying = false;
    if (this.bgmTimer) {
      clearTimeout(this.bgmTimer);
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

window.soundFX = new SoundFX();
