/**
 * renderer.js — Rendering SVG
 * SVGuitar per diagrammi accordi + fretboard custom SVG
 */

// SVGuitar è caricato come UMD globale: window.svguitar

const FRET_COUNT  = 16;
const STRING_COUNT = 6;
const STRING_NAMES = ['e','B','G','D','A','E']; // alta → bassa
const OPEN_NOTES   = ['E4','B3','G3','D3','A2','E2']; // corda aperta

// Dimensioni fretboard SVG
const FB = {
  marginLeft:   40,
  marginRight:  20,
  marginTop:    24,
  marginBottom: 20,
  stringSpacing: 28,
  fretSpacing:   52,
  noteRadius:    11,
};

export const Renderer = {
  _state:    null,
  _guitars:  {},   // cache istanze SVGuitar per card

  init(state) {
    this._state = state;
  },

  // ── Render tutti i diagrammi ──────────────
  renderAllDiagrams() {
    const { progression } = this._state;
    progression.forEach((chord, i) => {
      this.renderDiagram(i, chord);
    });
  },

  // ── Render singolo diagramma ──────────────
  renderDiagram(index, chord) {
    const container = document.getElementById(`diagram-${index}`);
    if (!container) return;

    const voicings = chord.voicings || [];
    const shape = voicings[chord.voicingIndex] || voicings[0];

    if (!shape || !window.svguitar?.SVGuitarChord) {
      container.innerHTML = `<div class="diagram-placeholder">${chord.chordName}</div>`;
      return;
    }

    // Pulisci container
    container.innerHTML = '';

    // Fret indicator (convenzione chitarra: "5fr", "7fr"...)
    if (shape.baseFret > 1) {
      const fretLabel = document.createElement('div');
      fretLabel.className = 'fret-indicator';
      fretLabel.textContent = shape.baseFret + 'fr';
      container.appendChild(fretLabel);
    }

    const svgEl = document.createElement('div');
    svgEl.className = 'diagram-svg-wrap';
    container.appendChild(svgEl);

    try {
      const guitar = new window.svguitar.SVGuitarChord(svgEl);

      guitar
        .configure({
          strings: 6,
          frets: 4,
          position: shape.baseFret > 1 ? shape.baseFret : 1,
          tuning: [],
          style: 'normal',
          nutSize: 0.65,
          stringWidth: 1,
          fretSize: 1.5,
          fingerSize: 0.65,
          fingerTextSize: 0.38,
          strokeWidth: 1.5,
          color: '#1A1A1A',
          emptyStringIndicatorSize: 0.6,
          labelFontSize: 0.38,
          fretLabelFontSize: 0.38,
          fretLabelPosition: 'right',
          nutColor: '#1A1A1A',
          fretsColor: '#CCCCCC',
          stringColor: '#666666',
          backgroundColor: 'transparent',
          fontFamily: 'Inter, sans-serif',
          showTuning: false,
          title: '',
          fixedDiagramPosition: false,
        })
        .chord({
          fingers: this._buildFingers(shape),
          barres:  this._buildBarres(shape),
        })
        .draw();

      // Cache istanza per aggiornamenti
      this._guitars[index] = guitar;
    } catch(e) {
      console.warn(`SVGuitar error on card ${index}:`, e);
      container.innerHTML = `<div class="diagram-placeholder">${chord.chordName}<br><small>${shape.label || ''}</small></div>`;
    }
  },

  // ── Converti frets array in fingers SVGuitar ─
  _buildFingers(shape) {
    const { frets, fingers } = shape;
    const result = [];
    // SVGuitar: stringa 1 = più alta (e), stringa 6 = più bassa (E)
    // frets array: [E,A,D,G,B,e] → invertiamo
    const reversedFrets   = [...frets].reverse();
    const reversedFingers = fingers ? [...fingers].reverse() : [];

    reversedFrets.forEach((fret, idx) => {
      const stringNum = idx + 1; // 1-6
      if (fret === -1) {
        result.push([stringNum, 'x']);
      } else if (fret === 0) {
        result.push([stringNum, 0]);
      } else {
        const finger = reversedFingers[idx] || 0;
        result.push([stringNum, fret, finger > 0 ? String(finger) : undefined]);
      }
    });

    return result;
  },

  // ── Converti barres ───────────────────────
  // I barres sono già in formato {fromString, toString, fret} dopo _convertBarres in chords.js
  _buildBarres(shape) {
    if (!shape.barres?.length) return [];
    return shape.barres.map(b => ({
      fromString: b.fromString,
      toString:   b.toString,
      fret:       b.fret,
    }));
  },

  // ── Render fretboard SVG ──────────────────
  renderFretboard() {
    const svg = document.getElementById('fretboard-svg');
    if (!svg) return;

    const { key, resolvedMode, fretboardSub, displayMode } = this._state;
    const Engine = window.CapriceApp?._engine || this._getEngine();

    // Calcola dimensioni
    const w = FB.marginLeft + FRET_COUNT * FB.fretSpacing + FB.marginRight;
    const h = FB.marginTop + (STRING_COUNT - 1) * FB.stringSpacing + FB.marginBottom + 20;

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', h);
    svg.innerHTML = '';

    const scaleNotes = Engine?.getScaleNotes?.() || [];
    const pentaNotes = Engine?.getPentatonicNotes?.() || [];
    const rootNote   = key;

    // Background
    this._svgRect(svg, 0, 0, w, h, { fill: 'transparent' });

    // Dot di posizione (3,5,7,9,12,15)
    const dotFrets = [3,5,7,9,12,15];
    dotFrets.forEach(fret => {
      const x = FB.marginLeft + (fret - 0.5) * FB.fretSpacing;
      const y = FB.marginTop + (STRING_COUNT - 1) * FB.stringSpacing / 2;
      if (fret === 12) {
        // doppio dot
        this._svgCircle(svg, x, y - 8, 4, { class: 'fb-position-dot' });
        this._svgCircle(svg, x, y + 8, 4, { class: 'fb-position-dot' });
      } else {
        this._svgCircle(svg, x, y, 4, { class: 'fb-position-dot' });
      }
    });

    // Corde (orizzontali)
    for (let s = 0; s < STRING_COUNT; s++) {
      const y = FB.marginTop + s * FB.stringSpacing;
      const thickness = 0.8 + (s * 0.25); // corde più basse più spesse
      this._svgLine(svg,
        FB.marginLeft, y,
        FB.marginLeft + FRET_COUNT * FB.fretSpacing, y,
        { class: 'fb-string', 'stroke-width': thickness }
      );
    }

    // Tasti (verticali)
    for (let f = 0; f <= FRET_COUNT; f++) {
      const x = FB.marginLeft + f * FB.fretSpacing;
      const isNut = f === 0;
      this._svgLine(svg,
        x, FB.marginTop,
        x, FB.marginTop + (STRING_COUNT - 1) * FB.stringSpacing,
        { class: 'fb-fret', 'stroke-width': isNut ? 3 : 1, stroke: isNut ? '#1A1A1A' : '#CCCCCC' }
      );
    }

    // Label fret
    [1,3,5,7,9,12,15].forEach(fret => {
      const x = FB.marginLeft + (fret - 0.5) * FB.fretSpacing;
      const y = FB.marginTop + (STRING_COUNT - 1) * FB.stringSpacing + 16;
      this._svgText(svg, x, y, String(fret), { class: 'fb-fret-label' });
    });

    // Note sulla fretboard
    for (let s = 0; s < STRING_COUNT; s++) {
      const openNote = OPEN_NOTES[s].replace(/\d/,'');
      for (let f = 0; f <= FRET_COUNT; f++) {
        const note = this._noteAtPosition(openNote, f);
        const isInScale  = scaleNotes.includes(note);
        const isInPenta  = pentaNotes.includes(note);
        const isRoot     = note === rootNote;

        if (!isInScale && fretboardSub !== 'forms') continue;

        const x = FB.marginLeft + (f === 0 ? -FB.fretSpacing * 0.5 : (f - 0.5) * FB.fretSpacing);
        const y = FB.marginTop + s * FB.stringSpacing;

        let cls = 'fb-note';
        let fillColor = '#1A1A1A';

        if (isRoot) {
          cls += ' root';
          fillColor = '#C0392B';
        } else if (fretboardSub === 'pentatonic' && isInPenta) {
          cls += ' pentatonic';
          fillColor = '#2B4B7A';
        } else if (fretboardSub === 'pentatonic' && !isInPenta) {
          cls += ' out-of-scale';
        }

        const g = this._svgG(svg, { class: cls });
        this._svgCircle(g, x, y, FB.noteRadius, { class: 'fb-note-circle', fill: fillColor });

        // Testo: intervallo o nota
        const label = displayMode === 'note'
          ? note
          : this._getInterval(note, rootNote, scaleNotes);

        this._svgText(g, x, y, label, {
          class: 'fb-note-text',
          fill: '#fff',
          'font-size': '9',
          'font-weight': '600',
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
        });
      }
    }

    // Aggiorna titolo
    const Engine2 = this._getEngine();
    const modeLabel = Engine2?.getModeLabel?.(resolvedMode) || resolvedMode;
    const titleEl = document.getElementById('fretboard-title');
    if (titleEl) titleEl.textContent = `Scala ${key} ${modeLabel}`;
  },

  // ── Nota a posizione (corda aperta + tasto) ─
  _noteAtPosition(openNote, fret) {
    const notes = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
    const enharmonic = { 'Db':'C#','D#':'Eb','Gb':'F#','G#':'Ab','A#':'Bb' };
    const norm = enharmonic[openNote] || openNote;
    const idx = notes.indexOf(norm);
    if (idx === -1) return openNote;
    return notes[(idx + fret) % 12];
  },

  // ── Intervallo relativo alla root ─────────
  _getInterval(note, root, scaleNotes) {
    const notes = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
    const enharmonic = { 'Db':'C#','D#':'Eb','Gb':'F#','G#':'Ab','A#':'Bb' };
    const n = enharmonic[note] || note;
    const r = enharmonic[root] || root;
    const ni = notes.indexOf(n);
    const ri = notes.indexOf(r);
    if (ni === -1 || ri === -1) return note;
    const semi = (ni - ri + 12) % 12;
    const intervalMap = { 0:'1',2:'2',3:'b3',4:'3',5:'4',6:'b5',7:'5',8:'b6',9:'6',10:'b7',11:'7' };
    return intervalMap[semi] || '?';
  },

  // ── Utility SVG ──────────────────────────
  _ns: 'http://www.w3.org/2000/svg',

  _svgEl(tag, attrs) {
    const el = document.createElementNS(this._ns, tag);
    Object.entries(attrs || {}).forEach(([k,v]) => el.setAttribute(k, v));
    return el;
  },

  _svgRect(parent, x, y, w, h, attrs) {
    const el = this._svgEl('rect', { x, y, width: w, height: h, ...attrs });
    parent.appendChild(el); return el;
  },

  _svgCircle(parent, cx, cy, r, attrs) {
    const el = this._svgEl('circle', { cx, cy, r, ...attrs });
    parent.appendChild(el); return el;
  },

  _svgLine(parent, x1, y1, x2, y2, attrs) {
    const el = this._svgEl('line', { x1, y1, x2, y2, ...attrs });
    parent.appendChild(el); return el;
  },

  _svgText(parent, x, y, text, attrs) {
    const el = this._svgEl('text', { x, y, ...attrs });
    el.textContent = text;
    parent.appendChild(el); return el;
  },

  _svgG(parent, attrs) {
    const el = this._svgEl('g', attrs);
    parent.appendChild(el); return el;
  },

  _getEngine() {
    // Accesso circolare tramite import dinamico gestito da app.js
    return window.CapriceApp?._engine;
  },
};
