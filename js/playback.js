/**
 * playback.js — Playback audio
 * Web Audio API: synth accordi + groove scheduler + metronomo
 */

// Frequenze MIDI base per ogni nota
const NOTE_FREQS = {
  'C':261.63,'C#':277.18,'Db':277.18,'D':293.66,'D#':311.13,
  'Eb':311.13,'E':329.63,'F':349.23,'F#':369.99,'Gb':369.99,
  'G':392.00,'G#':415.30,'Ab':415.30,'A':440.00,'A#':466.16,
  'Bb':466.16,'B':493.88,
};

// Note aperte per ogni corda (E2 A2 D3 G3 B3 E4)
const OPEN_FREQ = [82.41, 110.00, 146.83, 196.00, 246.94, 329.63];
const OPEN_NOTES_ARR = ['E','A','D','G','B','E'];

export const Playback = {
  _state:   null,
  _ctx:     null,
  _isPlaying: false,
  _scheduleId: null,
  _currentChordIdx: 0,
  _nextBeatTime: 0,
  _lookahead: 0.1,     // secondi look-ahead scheduler
  _scheduleInterval: 50, // ms tra scheduler calls

  init(state) {
    this._state = state;
  },

  // ── Crea AudioContext lazy ────────────────
  _getCtx() {
    if (!this._ctx) {
      this._ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this._ctx.state === 'suspended') {
      this._ctx.resume();
    }
    return this._ctx;
  },

  // ── Imposta BPM ──────────────────────────
  setTempo(bpm) {
    // Il tempo viene letto dinamicamente dallo state ad ogni beat
  },

  // ── Avvia playback ───────────────────────
  play() {
    if (this._isPlaying) return;
    this._isPlaying = true;

    const ctx = this._getCtx();
    this._currentChordIdx = 0;
    this._nextBeatTime = ctx.currentTime + 0.1;

    this._scheduleLoop();
  },

  // ── Ferma playback ───────────────────────
  stop() {
    this._isPlaying = false;
    if (this._scheduleId) {
      clearTimeout(this._scheduleId);
      this._scheduleId = null;
    }
    // Rimuovi highlight
    document.querySelectorAll('.playing-now').forEach(el => el.classList.remove('playing-now'));
  },

  // ── Scheduler look-ahead ─────────────────
  _scheduleLoop() {
    if (!this._isPlaying) return;

    const ctx = this._getCtx();
    const s   = this._state;
    const bpm = s.tempo || 80;
    const secondsPerBeat = 60 / bpm;
    const beatsPerChord  = 4; // 1 accordo = 4 beat (1 misura)
    const chordDuration  = secondsPerBeat * beatsPerChord;

    const groove   = s._data?.grooves?.[s.groove];
    const steps    = groove?.steps || [];
    const stepsLen = groove?.stepsPerBar || 16;
    const stepDur  = chordDuration / stepsLen;

    // Schedula finché dentro la finestra look-ahead
    while (this._nextBeatTime < ctx.currentTime + this._lookahead) {
      const prog = s.progression;
      if (!prog.length) break;

      const idx   = this._currentChordIdx % prog.length;
      const chord = prog[idx];

      // Schedula accordo (se chordsEnabled)
      if (s.chordsEnabled) {
        this._scheduleChordSound(chord, this._nextBeatTime, chordDuration * 0.85);
      }

      // Schedula groove ritmico (se rhythmEnabled)
      if (s.rhythmEnabled && steps.length) {
        steps.forEach(step => {
          const t = this._nextBeatTime + step.i * stepDur;
          this._scheduleStrum(chord, t, step.vel, step.dir === 'D');
        });
      }

      // Highlight card
      this._highlightCard(idx, this._nextBeatTime, ctx);

      this._nextBeatTime += chordDuration;
      this._currentChordIdx++;
    }

    this._scheduleId = setTimeout(() => this._scheduleLoop(), this._scheduleInterval);
  },

  // ── Suona un accordo (cluster oscillatori) ─
  _scheduleChordSound(chord, startTime, duration) {
    const ctx = this._getCtx();
    const freqs = this._chordFreqs(chord);
    if (!freqs.length) return;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, startTime);
    masterGain.gain.linearRampToValueAtTime(0.18, startTime + 0.02);
    masterGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    masterGain.connect(ctx.destination);

    freqs.forEach((freq, i) => {
      if (!freq) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      // Leggero detune per suono più caldo
      osc.detune.setValueAtTime((i % 2 === 0 ? 1 : -1) * 3, startTime);

      // Attacco morbido per ogni nota
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.4 / freqs.length, startTime + 0.01 + i * 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(gain);
      gain.connect(masterGain);

      osc.start(startTime + i * 0.005); // arpeggiate leggermente
      osc.stop(startTime + duration);
    });
  },

  // ── Schedula singolo strum (groove) ───────
  _scheduleStrum(chord, time, velocity, isDown) {
    const ctx = this._getCtx();
    const freqs = this._chordFreqs(chord);
    const ordered = isDown ? freqs : [...freqs].reverse();

    ordered.forEach((freq, i) => {
      if (!freq) return;
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);

      const t = time + i * 0.008; // arpeggio strum
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(velocity * 0.08, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

      // Filtro per tono caldo
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2000, t);
      filter.Q.setValueAtTime(1, t);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      osc.stop(t + 0.3);
    });
  },

  // ── Suona accordo singolo (click card) ────
  playChord(chord) {
    const ctx = this._getCtx();
    const now = ctx.currentTime;
    this._scheduleChordSound(chord, now, 1.2);
  },

  // ── Frequenze dalle diteggiature ──────────
  _chordFreqs(chord) {
    const voicings = chord.voicings || [];
    const shape = voicings[chord.voicingIndex] || voicings[0];

    if (!shape) return this._chordFreqsFromName(chord.chordName);

    // Usa array midi di guitar.json se disponibile (più preciso)
    if (shape.midi?.length) {
      return shape.midi.map(m => 440 * Math.pow(2, (m - 69) / 12));
    }

    // Fallback: calcolo da frets
    const freqs = [];
    (shape.frets || []).forEach((fret, stringIdx) => {
      if (fret === -1) return;
      freqs.push(OPEN_FREQ[stringIdx] * Math.pow(2, fret / 12));
    });
    return freqs.length ? freqs : this._chordFreqsFromName(chord.chordName);
  },

  // ── Fallback: frequenze da nome accordo ───
  _chordFreqsFromName(chordName) {
    // Parse root
    const m = chordName.match(/^([A-G][#b]?)/);
    if (!m) return [];
    const root = m[1];
    const baseFreq = NOTE_FREQS[root] || 261.63;
    const isMinor = chordName.includes('m') && !chordName.includes('maj');

    // Triade semplice
    return [
      baseFreq / 2,           // root bassa
      baseFreq * (isMinor ? 1.189 : 1.260), // terza
      baseFreq * 1.498,       // quinta
      baseFreq,               // root alta
    ];
  },

  // ── Highlight card durante playback ───────
  _highlightCard(idx, time, ctx) {
    const delay = Math.max(0, (time - ctx.currentTime) * 1000);
    setTimeout(() => {
      if (!this._isPlaying) return;
      document.querySelectorAll('.playing-now').forEach(el => el.classList.remove('playing-now'));
      const card = document.getElementById(`card-${idx}`);
      card?.classList.add('playing-now');
    }, delay);
  },
};
