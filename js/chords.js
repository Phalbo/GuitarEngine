/**
 * chords.js — Gestione voicing con guitar.json (chords-db)
 *
 * guitar.json struttura:
 *   data.chords['C'] → [{key, suffix, positions:[{frets,fingers,baseFret,barres,midi}]}]
 *   barres: array di interi (numero fret relativo alla posizione)
 *   keys nel db: 'C','Csharp','D','Eb','E','F','Fsharp','G','Ab','A','Bb','B'
 */

const TYPE_TO_SUFFIX = {
  'maj':   'major',
  'm':     'minor',
  '7':     '7',
  'maj7':  'maj7',
  'm7':    'm7',
  'dim':   'dim',
  'dim7':  'dim7',
  'aug':   'aug',
  'add9':  'add9',
  'sus2':  'sus2',
  'sus4':  'sus4',
  'sus':   'sus4',
  '5':     '5',
  'power': '5',
  '9':     '9',
  'm9':    'm9',
  '11':    '11',
  '13':    '13',
  'maj9':  'maj9',
  'm6':    'm6',
};

const FALLBACK_CHAIN = {
  'maj7':  ['maj7','major'],
  'm7':    ['m7','minor'],
  'add9':  ['add9','major'],
  'sus2':  ['sus2','major'],
  'sus4':  ['sus4','major'],
  '9':     ['9','7','major'],
  'm9':    ['m9','m7','minor'],
  '11':    ['11','m7','minor'],
  '13':    ['13','7','major'],
  'maj9':  ['maj9','maj7','major'],
  'power': ['5','minor'],
  '5':     ['5','minor'],
  'dim7':  ['dim7','dim'],
  'aug':   ['aug','major'],
  'm':     ['minor'],
};

const NOTE_TO_DB_KEY = {
  'C':'C', 'C#':'Csharp', 'Db':'Csharp',
  'D':'D', 'D#':'Eb',     'Eb':'Eb',
  'E':'E',
  'F':'F', 'F#':'Fsharp', 'Gb':'Fsharp',
  'G':'G', 'G#':'Ab',     'Ab':'Ab',
  'A':'A', 'A#':'Bb',     'Bb':'Bb',
  'B':'B',
};

export const Chords = {
  _state: null,
  _db:    null,
  _cache: {},

  async init(state) {
    this._state = state;
    await this._loadDB();
  },

  async _loadDB() {
    try {
      const r = await fetch('libs/guitar.json');
      const data = await r.json();
      this._db = data.chords;
      console.log('guitar.json caricato ✓', Object.keys(this._db).length, 'keys');
    } catch(e) {
      console.error('Errore guitar.json:', e);
      this._db = {};
    }
  },

  getVoicings(chordName, chordType) {
    const { chordOptions } = this._state;
    const cacheKey = `${chordName}|${chordType}|${chordOptions.join(',')}`;
    if (this._cache[cacheKey]) return this._cache[cacheKey];

    const { root } = this._parseChordName(chordName, chordType);
    const type = chordType || 'maj';

    let rawPositions = this._lookup(root, type);

    if (!rawPositions.length) {
      const fallbacks = FALLBACK_CHAIN[type] || ['major'];
      for (const fb of fallbacks) {
        rawPositions = this._lookup(root, fb);
        if (rawPositions.length) break;
      }
    }

    if (!rawPositions.length) {
      rawPositions = this._lookup(root, 'major');
    }

    rawPositions = this._filterByOptions(rawPositions, type, chordOptions);

    const result = rawPositions.length
      ? rawPositions.map(p => this._normalize(p, root, type))
      : [this._defaultShape(root)];

    this._cache[cacheKey] = result;
    return result;
  },

  _lookup(note, type) {
    if (!this._db) return [];
    const dbKey = NOTE_TO_DB_KEY[note];
    if (!dbKey || !this._db[dbKey]) return [];
    const suffix = TYPE_TO_SUFFIX[type] || type;
    const entry = this._db[dbKey].find(e => e.suffix === suffix);
    return entry?.positions || [];
  },

  // Normalizza posizione: converte barres da int[] a oggetti SVGuitar
  _normalize(pos, root, type) {
    return {
      frets:    pos.frets,
      fingers:  pos.fingers || [],
      baseFret: pos.baseFret || 1,
      barres:   this._convertBarres(pos.barres || [], pos.frets),
      midi:     pos.midi || [],
      capo:     pos.capo || false,
      label:    this._makeLabel(pos),
    };
  },

  // guitar.json barres = [N] dove N è il valore di fret (relativo) che forma la barrè
  // SVGuitar vuole {fromString, toString, fret}
  // frets[0]=stringa E bassa (str6), frets[5]=stringa e alta (str1)
  _convertBarres(barres, frets) {
    if (!barres?.length || !frets?.length) return [];
    return barres.map(barreFretVal => {
      const stringNums = [];
      frets.forEach((f, idx) => {
        if (f === barreFretVal) {
          stringNums.push(6 - idx); // idx0→str6, idx5→str1
        }
      });
      if (stringNums.length < 2) return null;
      return {
        fromString: Math.max(...stringNums),
        toString:   Math.min(...stringNums),
        fret:       barreFretVal,
      };
    }).filter(Boolean);
  },

  _filterByOptions(positions, type, options) {
    if (!positions.length) return positions;
    const isPower   = type === 'power' || type === '5';
    const isSus     = ['sus2','sus4','sus','add9'].includes(type);
    const isSeventh = ['7','maj7','m7','9','m9','11','13','maj9','dim7','m6'].includes(type);

    const filtered = positions.filter(pos => {
      const hasBarre = pos.barres?.length > 0;
      const isOpen   = !hasBarre && pos.baseFret === 1;
      if (isPower   && !options.includes('power'))   return false;
      if (isSus     && !options.includes('sus'))     return false;
      if (isSeventh && !options.includes('seventh')) return false;
      if (hasBarre  && !options.includes('barre'))   return false;
      if (isOpen    && !options.includes('open') && options.includes('barre')) return false;
      return true;
    });

    // Se il filtro elimina tutto, restituisce tutti (mai vuoto)
    return filtered.length ? filtered : positions;
  },

  _parseChordName(chordName, chordType) {
    const m = chordName.match(/^([A-G][#b]?)(.*)/);
    return {
      root: m ? m[1] : chordName,
      type: chordType || (m ? m[2] || 'maj' : 'maj'),
    };
  },

  _defaultShape(root) {
    return {
      frets:    [0,2,2,1,0,0],
      fingers:  [0,2,3,1,0,0],
      baseFret: 1,
      barres:   [],
      midi:     [],
      label:    `${root} (approx)`,
    };
  },

  _makeLabel(pos) {
    if (pos.barres?.length > 0) {
      const fret = pos.baseFret;
      const form = fret <= 2 ? 'E'
                 : fret <= 4 ? 'D'
                 : fret <= 6 ? 'C'
                 : fret <= 8 ? 'A' : 'G';
      return `BARRÉ FORMA ${form}`;
    }
    return 'APERTA';
  },

  getShapeBadge(shape) {
    if (!shape) return '';
    return shape.label || (shape.barres?.length ? 'BARRÉ' : 'APERTA');
  },
};
