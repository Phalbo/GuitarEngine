/**
 * renderer.js — Rendering SVG
 * SVGuitar per diagrammi accordi + fretboard custom SVG
 */

const FRET_COUNT   = 16;
const STRING_COUNT = 6;
const STRING_NAMES = ['e','B','G','D','A','E'];
const OPEN_NOTES   = ['E4','B3','G3','D3','A2','E2'];
const OPEN_FREQS   = [329.63, 246.94, 196.00, 146.83, 110.00, 82.41]; // e B G D A E

const FB = {
  marginLeft:    40,
  marginRight:   20,
  marginTop:     24,
  marginBottom:  20,
  stringSpacing: 28,
  fretSpacing:   52,
  noteRadius:    11,
};

const CAGED_FORMS = {
  C: { offset: 0,  label: 'Forma C', fretSpan: 4 },
  A: { offset: 3,  label: 'Forma A', fretSpan: 4 },
  G: { offset: 5,  label: 'Forma G', fretSpan: 4 },
  E: { offset: 7,  label: 'Forma E', fretSpan: 4 },
  D: { offset: 10, label: 'Forma D', fretSpan: 4 },
};

export const Renderer = {
  _state:   null,
  _guitars: {},

  init(state) {
    this._state = state;
  },

  renderAllDiagrams() {
    const { progression } = this._state;
    progression.forEach((chord, i) => {
      this.renderDiagram(i, chord);
    });
  },

  renderDiagram(index, chord) {
    const container = document.getElementById(`diagram-${index}`);
    if (!container) return;

    const voicings = chord.voicings || [];
    const shape = voicings[chord.voicingIndex] || voicings[0];

    if (!shape || !window.svguitar?.SVGuitarChord) {
      container.innerHTML = `<div class="diagram-placeholder">${chord.chordName}</div>`;
      return;
    }

    container.innerHTML = '';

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
      this._guitars[index] = guitar;
    } catch(e) {
      console.warn(`SVGuitar error on card ${index}:`, e);
      container.innerHTML = `<div class="diagram-placeholder">${chord.chordName}<br><small>${shape.label || ''}</small></div>`;
    }
  },

  _buildFingers(shape) {
    const { frets, fingers } = shape;
    const result = [];
    const reversedFrets   = [...frets].reverse();
    const reversedFingers = fingers ? [...fingers].reverse() : [];
    reversedFrets.forEach((fret, idx) => {
      const stringNum = idx + 1;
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

    const { key, resolvedMode, fretboardSub, displayMode, cagedForm } = this._state;
    const Engine = window.CapriceApp?._engine || this._getEngine();

    const w = FB.marginLeft + FRET_COUNT * FB.fretSpacing + FB.marginRight;
    const h = FB.marginTop + (STRING_COUNT - 1) * FB.stringSpacing + FB.marginBottom + 20;

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', h);
    svg.innerHTML = '';

    // Gestione bottoni CAGED
    const cagedBtnsEl = document.getElementById('caged-buttons');
    if (cagedBtnsEl) {
      if (fretboardSub === 'forms') {
        this._renderCAGEDButtons(cagedBtnsEl);
        cagedBtnsEl.style.display = 'flex';
      } else {
        cagedBtnsEl.style.display = 'none';
      }
    }

    const scaleNotes = Engine?.getScaleNotes?.() || [];
    const pentaNotes = Engine?.getPentatonicNotes?.() || [];
    const rootNote   = key;

    this._svgRect(svg, 0, 0, w, h, { fill: 'transparent' });

    // CAGED highlight (disegnato sotto le note)
    if (fretboardSub === 'forms') {
      this._renderCAGEDHighlight(svg, cagedForm || 'C');
    }

    // Dot posizione
    const dotFrets = [3,5,7,9,12,15];
    dotFrets.forEach(fret => {
      const x = FB.marginLeft + (fret - 0.5) * FB.fretSpacing;
      const y = FB.marginTop + (STRING_COUNT - 1) * FB.stringSpacing / 2;
      if (fret === 12) {
        this._svgCircle(svg, x, y - 8, 4, { class: 'fb-position-dot' });
        this._svgCircle(svg, x, y + 8, 4, { class: 'fb-position-dot' });
      } else {
        this._svgCircle(svg, x, y, 4, { class: 'fb-position-dot' });
      }
    });

    // Corde
    for (let s = 0; s < STRING_COUNT; s++) {
      const y = FB.marginTop + s * FB.stringSpacing;
      const thickness = 0.8 + (s * 0.25);
      this._svgLine(svg,
        FB.marginLeft, y,
        FB.marginLeft + FRET_COUNT * FB.fretSpacing, y,
        { class: 'fb-string', 'stroke-width': thickness }
      );
    }

    // Tasti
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
        const isInScale = scaleNotes.includes(note);
        const isInPenta = pentaNotes.includes(note);
        const isRoot    = note === rootNote;

        if (!isInScale) continue;

        const x = f === 0
          ? FB.marginLeft - FB.fretSpacing * 0.5
          : FB.marginLeft + (f - 0.5) * FB.fretSpacing;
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

        // In forms mode: dimma le note fuori dalla forma CAGED selezionata
        if (fretboardSub === 'forms') {
          const form = CAGED_FORMS[cagedForm || 'C'];
          const inForm = form && f >= form.offset && f <= form.offset + form.fretSpan;
          if (!inForm && !isRoot) {
            cls += ' out-of-caged';
          }
        }

        const g = this._svgG(svg, { class: cls });
        this._svgCircle(g, x, y, FB.noteRadius, { class: 'fb-note-circle', fill: fillColor });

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

        // Click: suona la nota
        const freq = OPEN_FREQS[s] * Math.pow(2, f / 12);
        g.style.cursor = 'pointer';
        g.addEventListener('click', () => {
          window.CapriceApp?._playback?.playNote(freq);
        });
        g.addEventListener('mouseenter', () => {
          g.setAttribute('transform', `translate(0,0) scale(1.18)`);
          g.style.transformOrigin = `${x}px ${y}px`;
        });
        g.addEventListener('mouseleave', () => {
          g.removeAttribute('transform');
        });
      }
    }

    const Engine2 = this._getEngine();
    const modeLabel = Engine2?.getModeLabel?.(resolvedMode) || resolvedMode;
    const titleEl = document.getElementById('fretboard-title');
    if (titleEl) titleEl.textContent = `Scala ${key} ${modeLabel}`;
  },

  _renderCAGEDButtons(container) {
    const s = this._state;
    container.innerHTML = '';
    Object.entries(CAGED_FORMS).forEach(([key, form]) => {
      const btn = document.createElement('button');
      btn.className = 'caged-btn' + (s.cagedForm === key ? ' active' : '');
      btn.textContent = key;
      btn.title = form.label;
      btn.addEventListener('click', () => {
        s.cagedForm = key;
        this.renderFretboard();
      });
      container.appendChild(btn);
    });
  },

  _renderCAGEDHighlight(svg, formKey) {
    const form = CAGED_FORMS[formKey];
    if (!form) return;

    const startFret = form.offset;
    const endFret   = form.offset + form.fretSpan;

    const x1 = startFret === 0
      ? FB.marginLeft - FB.fretSpacing * 0.75
      : FB.marginLeft + (startFret - 0.5) * FB.fretSpacing - FB.noteRadius - 4;
    const x2 = FB.marginLeft + (endFret - 0.5) * FB.fretSpacing + FB.noteRadius + 4;
    const y1 = FB.marginTop - FB.noteRadius - 4;
    const y2 = FB.marginTop + (STRING_COUNT - 1) * FB.stringSpacing + FB.noteRadius + 4;

    const rect = this._svgEl('rect', {
      x: x1,
      y: y1,
      width:  x2 - x1,
      height: y2 - y1,
      class:  'caged-highlight',
      rx: 8,
    });
    svg.appendChild(rect);
  },

  _noteAtPosition(openNote, fret) {
    const notes = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
    const enharmonic = { 'Db':'C#','D#':'Eb','Gb':'F#','G#':'Ab','A#':'Bb' };
    const norm = enharmonic[openNote] || openNote;
    const idx = notes.indexOf(norm);
    if (idx === -1) return openNote;
    return notes[(idx + fret) % 12];
  },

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
    return window.CapriceApp?._engine;
  },
};
