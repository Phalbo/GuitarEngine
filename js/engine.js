/**
 * engine.js — Motore armonico
 * Usa Tonal.js per teoria musicale, scale, accordi, modi
 */

// Tonal.js è caricato come UMD globale via CDN
// Riferimento: window.Tonal

const MODES = ['Ionian','Dorian','Phrygian','Lydian','Mixolydian','Aeolian','Locrian'];

// Intervalli modali (semitoni dal grado 1)
const MODE_INTERVALS = {
  Ionian:     [0,2,4,5,7,9,11],
  Dorian:     [0,2,3,5,7,9,10],
  Phrygian:   [0,1,3,5,7,8,10],
  Lydian:     [0,2,4,6,7,9,11],
  Mixolydian: [0,2,4,5,7,9,10],
  Aeolian:    [0,2,3,5,7,8,10],
  Locrian:    [0,1,3,5,6,8,10],
};

// Qualità accordo per grado in ogni modo
const MODE_CHORD_QUALITY = {
  Ionian:     ['maj','m','m','maj','maj','m','dim'],
  Dorian:     ['m','m','maj','maj','m','dim','maj'],
  Phrygian:   ['m','maj','maj','m','dim','maj','m'],
  Lydian:     ['maj','maj','m','dim','maj','m','m'],
  Mixolydian: ['maj','m','dim','maj','m','m','maj'],
  Aeolian:    ['m','dim','maj','m','m','maj','maj'],
  Locrian:    ['dim','maj','m','m','maj','maj','m'],
};

// Nomi romani per le funzioni armoniche
const ROMAN_NAMES = {
  Ionian:     ['I – Tonica','ii – Supertonica','iii – Mediante','IV – Sottodominante','V – Dominante','vi – Relativa min.','vii° – Sensibile'],
  Dorian:     ['i – Tonica','ii – Supertonica','III – Mediante','IV – Sottodominante','v – Dominante','vi° – Sopradominante','VII – Subtonica'],
  Phrygian:   ['i – Tonica','bII – Napolitano','III – Mediante','iv – Sottodominante','v° – Dominante','VI – Sopradominante','bVII – Subtonica'],
  Lydian:     ['I – Tonica','II – Sopratonica','iii – Mediante','#iv° – Tritono','V – Dominante','vi – Relativa min.','vii – Mediante'],
  Mixolydian: ['I – Tonica','ii – Supertonica','iii° – Mediante','IV – Sottodominante','v – Dominante','vi – Sopradominante','bVII – Subtonica'],
  Aeolian:    ['i – Tonica','ii° – Supertonica','III – Mediante','iv – Sottodominante','v – Dominante','VI – Sopradominante','VII – Subtonica'],
  Locrian:    ['i° – Tonica','bII – Napolitano','iii – Mediante','iv – Sottodominante','bV – Dominante','bVI – Sopradominante','bVII – Subtonica'],
};

// Suffisso accordo per tipo
const TYPE_SUFFIX = {
  'maj': '', 'm': 'm', '7': '7', 'maj7': 'maj7', 'm7': 'm7',
  'dim': 'dim', 'dim7': 'dim7', 'aug': 'aug',
  'add9': 'add9', 'sus2': 'sus2', 'sus4': 'sus4',
  '9': '9', 'm9': 'm9', '11': '11', '13': '13',
  'power': '5',
};

// Estensioni compatibili per quality base
const EXTENSION_MAP = {
  'maj': { 'maj7':'maj7', 'add9':'add9', 'sus2':'sus2', 'sus4':'sus4' },
  'm':   { 'm7':'m7', 'm9':'m9', 'add9':'madd9', 'sus2':'sus2' },
};

export const Engine = {
  _state: null,

  init(state) {
    this._state = state;
  },

  // ── Risolve il modo effettivo ──────────────
  resolveMode() {
    const { mode, mood, _data } = this._state;

    if (mode !== 'Auto') return mode;

    // Prende le opzioni dal mood
    const moodData = _data.moods?.[mood];
    if (!moodData?.modeOptions) return 'Ionian';

    return this._weightedChoice(moodData.modeOptions, 'mode', 'weight');
  },

  // ── Genera array di gradi ─────────────────
  generateProgression() {
    const { mood, style, _data } = this._state;
    const resolvedMode = this._state.resolvedMode;

    const moodData  = _data.moods?.[mood];
    const styleData = _data.styles?.[style] || _data.styles?.['Auto'];
    const progData  = _data.progressions?.[resolvedMode];

    if (!progData || !moodData) return [1,4,5,1];

    // Sceglie lunghezza
    const lengths = moodData.progressionLengths || [4];
    const styleLengths = styleData?.preferredLengths;
    const validLengths = styleLengths
      ? lengths.filter(l => styleLengths.includes(l))
      : lengths;
    const len = validLengths.length
      ? validLengths[Math.floor(Math.random() * validLengths.length)]
      : lengths[0];

    const candidates = progData[String(len)] || progData['4'] || [];
    if (!candidates.length) return [1,4,5,1];

    // Filtra per stile se possibile
    const styleKey = style.toLowerCase().replace(' ','');
    const styleFiltered = candidates.filter(p =>
      p.styleAffinity.some(s => s === styleKey || style === 'Auto')
    );
    const pool = styleFiltered.length ? styleFiltered : candidates;

    // Scelta pesata
    const chosen = this._weightedChoice(pool, null, 'weight');
    return chosen ? chosen.degrees : [1,4,5,1];
  },

  // ── Costruisce accordo da grado + modo ────
  buildChord(degree, mode) {
    const { key, mood, _data } = this._state;
    const moodData   = _data.moods?.[mood];
    const voicPref   = _data.voicings?.byMood?.[mood];

    // Nota radice del grado
    const intervals = MODE_INTERVALS[mode] || MODE_INTERVALS.Ionian;
    const semitones = intervals[degree - 1] ?? 0;
    const rootNote  = this._transposeNote(key, semitones);

    // Qualità base dal modo
    const qualities = MODE_CHORD_QUALITY[mode] || MODE_CHORD_QUALITY.Ionian;
    let baseQuality = qualities[degree - 1] || 'maj';

    // Applica estensione dal mood se forceExtensions
    let chordType = baseQuality;
    if (moodData?.forceExtensions && moodData.allowedExtensions?.length) {
      const ext = this._pickExtension(baseQuality, moodData.allowedExtensions, voicPref);
      if (ext) chordType = ext;
    }

    const suffix = TYPE_SUFFIX[chordType] ?? '';
    const chordName = rootNote + suffix;
    const romanName = (ROMAN_NAMES[mode] || ROMAN_NAMES.Ionian)[degree - 1] || `${degree}`;

    return {
      degree,
      root: rootNote,
      chordName,
      chordType,
      romanName,
      mode,
    };
  },

  // ── Sceglie estensione compatibile ────────
  _pickExtension(baseQuality, allowed, voicPref) {
    // Preferenze voicing mood
    const prefer = voicPref?.preferTypes || [];
    const avoid  = voicPref?.avoidTypes  || [];

    const compatMap = EXTENSION_MAP[baseQuality] || {};
    const compatible = allowed.filter(ext => {
      if (avoid.includes(ext)) return false;
      // L'estensione deve essere compatibile con la qualità base
      if (ext === baseQuality) return true;
      if (ext === 'power') return true;
      if (baseQuality === 'maj' && ['maj7','add9','sus2','sus4','7','9','11','13'].includes(ext)) return true;
      if (baseQuality === 'm'   && ['m7','m9','add9','sus2','11'].includes(ext)) return true;
      return false;
    });

    if (!compatible.length) return null;

    // Preferisce i tipi indicati dal mood
    const preferred = compatible.filter(e => prefer.includes(e));
    const pool = preferred.length ? preferred : compatible;

    return pool[Math.floor(Math.random() * pool.length)];
  },

  // ── Ritorna le note della scala corrente ──
  getScaleNotes() {
    const { key, resolvedMode } = this._state;
    const mode = resolvedMode || 'Ionian';
    const intervals = MODE_INTERVALS[mode] || MODE_INTERVALS.Ionian;
    return intervals.map(semi => this._transposeNote(key, semi));
  },

  // ── Ritorna le note della pentatonica ─────
  getPentatonicNotes() {
    const { key, resolvedMode } = this._state;
    const mode = resolvedMode || 'Ionian';

    // Pentatonica maggiore/minore in base al modo
    const isMinorMode = ['Dorian','Phrygian','Aeolian','Locrian'].includes(mode);
    const pentatonicIntervals = isMinorMode
      ? [0,3,5,7,10]   // minore: 1 b3 4 5 b7
      : [0,2,4,7,9];   // maggiore: 1 2 3 5 6

    return pentatonicIntervals.map(semi => this._transposeNote(key, semi));
  },

  // ── Utility: trasponi nota di N semitoni ──
  _transposeNote(note, semitones) {
    if (!semitones) return note;
    try {
      // window.Tonal.Note.transpose(noteWithOctave, intervalName)
      const T = window.Tonal;
      if (T?.Note?.transpose && T?.Interval?.fromSemitones) {
        const interval = T.Interval.fromSemitones(semitones);
        const transposed = T.Note.transpose(note + '4', interval);
        // Rimuovi ottava dal risultato
        return transposed.replace(/\d+$/, '');
      }
    } catch(e) {}
    // Fallback manuale
    const notes = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
    const enharmonic = { 'Db':'C#','D#':'Eb','Gb':'F#','G#':'Ab','A#':'Bb' };
    const normalized = enharmonic[note] || note;
    const idx = notes.indexOf(normalized);
    if (idx === -1) return note;
    return notes[(idx + semitones) % 12];
  },

  // ── Utility: scelta pesata ────────────────
  _weightedChoice(arr, keyProp, weightProp) {
    if (!arr?.length) return null;
    const total = arr.reduce((s, x) => s + (x[weightProp] || 1), 0);
    let rand = Math.random() * total;
    for (const item of arr) {
      rand -= (item[weightProp] || 1);
      if (rand <= 0) return keyProp ? item[keyProp] : item;
    }
    return keyProp ? arr[arr.length-1][keyProp] : arr[arr.length-1];
  },

  // ── Label modo esteso ─────────────────────
  getModeLabel(mode) {
    const labels = {
      Ionian:     'Ionico (maggiore)',
      Dorian:     'Dorico',
      Phrygian:   'Frigio',
      Lydian:     'Lidio',
      Mixolydian: 'Misolidio',
      Aeolian:    'Eolio (minore)',
      Locrian:    'Locrio',
    };
    return labels[mode] || mode;
  },
};
