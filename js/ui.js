/**
 * ui.js — DOM, eventi, aggiornamento cards
 */

import { Engine }   from './engine.js';
import { Chords }   from './chords.js';
import { Renderer } from './renderer.js';
import { Playback } from './playback.js';
import { MidiExport } from './midi.js';

export const UI = {
  _state: null,
  _generate: null,
  _render: null,
  _swapSourceIdx: null,

  init(state) {
    this._state = state;
    this._generate = () => window.CapriceApp?.generate();
    this._render   = () => window.CapriceApp?.render();
    this._bindControls();
    this._bindTransport();
    this._bindCards();
    this._bindFretboard();
    this._bindMood();
  },

  // ── Controlli header ─────────────────────
  _bindControls() {
    const s = this._state;

    document.getElementById('sel-key')?.addEventListener('change', e => {
      s.key = e.target.value;
      this._generate();
    });

    document.getElementById('sel-mode')?.addEventListener('change', e => {
      s.mode = e.target.value;
      this._generate();
    });

    document.getElementById('sel-style')?.addEventListener('change', e => {
      s.style = e.target.value;
      this._generate();
    });

    document.getElementById('sel-metro')?.addEventListener('change', e => {
      s.metro = e.target.value;
    });

    document.getElementById('sel-groove')?.addEventListener('change', e => {
      s.groove = e.target.value;
      this._updatePatternLabel();
    });

    document.getElementById('sel-guitar')?.addEventListener('change', e => {
      s.guitar = e.target.value;
    });

    const slider = document.getElementById('slider-tempo');
    if (slider) {
      slider.addEventListener('input', e => {
        s.tempo = parseInt(e.target.value);
        this._updateTempoDisplay();
        Playback.setTempo(s.tempo);
      });
    }

    document.getElementById('chord-chips')?.addEventListener('click', e => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      const key = chip.dataset.chip;
      chip.classList.toggle('active');
      if (chip.classList.contains('active')) {
        if (!s.chordOptions.includes(key)) s.chordOptions.push(key);
      } else {
        s.chordOptions = s.chordOptions.filter(o => o !== key);
      }
      s.progression.forEach((chord) => {
        if (!chord.locked) {
          const voicings = Chords.getVoicings(chord.chordName, chord.chordType);
          chord.voicings = voicings;
          chord.voicingIndex = 0;
        }
      });
      this._render();
    });
  },

  // ── Transport ───────────────────────────
  _bindTransport() {
    const s = this._state;

    document.getElementById('btn-generate')?.addEventListener('click', () => {
      this._animateCards();
      this._generate();
    });

    document.getElementById('btn-rhythm')?.addEventListener('click', e => {
      s.rhythmEnabled = !s.rhythmEnabled;
      e.currentTarget.classList.toggle('active', s.rhythmEnabled);
      e.currentTarget.dataset.active = s.rhythmEnabled;
    });

    document.getElementById('btn-chords-toggle')?.addEventListener('click', e => {
      s.chordsEnabled = !s.chordsEnabled;
      e.currentTarget.classList.toggle('active', s.chordsEnabled);
      e.currentTarget.dataset.active = s.chordsEnabled;
    });

    document.getElementById('btn-play')?.addEventListener('click', () => {
      if (s.isPlaying) {
        Playback.stop();
        s.isPlaying = false;
        this._setPlayIcon(false);
      } else {
        Playback.play();
        s.isPlaying = true;
        this._setPlayIcon(true);
      }
    });

    document.getElementById('btn-reset')?.addEventListener('click', () => {
      Playback.stop();
      s.isPlaying = false;
      this._setPlayIcon(false);
      s.progression.forEach(c => c.locked = false);
      this._generate();
    });

    document.getElementById('btn-midi')?.addEventListener('click', () => {
      MidiExport.download(s);
    });
  },

  // ── Cards ───────────────────────────────
  _bindCards() {
    const grid = document.getElementById('cards-grid');
    if (!grid) return;

    grid.addEventListener('click', e => {
      const s = this._state;

      const lockBtn = e.target.closest('.btn-lock');
      if (lockBtn) {
        const card = lockBtn.closest('.chord-card');
        const idx  = parseInt(card.dataset.index);
        s.progression[idx].locked = !s.progression[idx].locked;
        lockBtn.classList.toggle('locked', s.progression[idx].locked);
        card.classList.toggle('locked', s.progression[idx].locked);
        return;
      }

      const prevBtn = e.target.closest('.btn-voicing-prev');
      if (prevBtn) {
        const idx = parseInt(prevBtn.dataset.index);
        const chord = s.progression[idx];
        if (chord.voicings.length > 1) {
          chord.voicingIndex = (chord.voicingIndex - 1 + chord.voicings.length) % chord.voicings.length;
          Renderer.renderDiagram(idx, chord);
          this._updateVoicingCount(idx, chord);
          this._updateShapeBadge(idx, chord);
        }
        return;
      }

      const nextBtn = e.target.closest('.btn-voicing-next');
      if (nextBtn) {
        const idx = parseInt(nextBtn.dataset.index);
        const chord = s.progression[idx];
        if (chord.voicings.length > 1) {
          chord.voicingIndex = (chord.voicingIndex + 1) % chord.voicings.length;
          Renderer.renderDiagram(idx, chord);
          this._updateVoicingCount(idx, chord);
          this._updateShapeBadge(idx, chord);
        }
        return;
      }

      const playBtn = e.target.closest('.btn-play-chord');
      if (playBtn) {
        const idx = parseInt(playBtn.dataset.index);
        const chord = s.progression[idx];
        Playback.playChord(chord);
        const card = document.getElementById(`card-${idx}`);
        card?.classList.add('playing-now');
        setTimeout(() => card?.classList.remove('playing-now'), 600);
        return;
      }

      const menuBtn = e.target.closest('.btn-menu-card');
      if (menuBtn) {
        const card = menuBtn.closest('.chord-card');
        const idx  = parseInt(card.dataset.index);
        this._handleSwapClick(idx);
        return;
      }
    });
  },

  // ── Swap logic ───────────────────────────
  _handleSwapClick(idx) {
    if (this._swapSourceIdx === null) {
      this._swapSourceIdx = idx;
      document.getElementById(`card-${idx}`)?.classList.add('swap-source');
      const len = this._state.progression.length;
      for (let i = 0; i < len; i++) {
        if (i !== idx) {
          document.getElementById(`card-${i}`)?.classList.add('swap-target');
        }
      }
    } else if (this._swapSourceIdx === idx) {
      this._cancelSwap();
    } else {
      const a = this._swapSourceIdx;
      const b = idx;
      const prog = this._state.progression;
      [prog[a], prog[b]] = [prog[b], prog[a]];
      this._cancelSwap();
      const cardA = document.getElementById(`card-${a}`);
      const cardB = document.getElementById(`card-${b}`);
      cardA?.classList.add('swap-flash');
      cardB?.classList.add('swap-flash');
      setTimeout(() => {
        cardA?.classList.remove('swap-flash');
        cardB?.classList.remove('swap-flash');
      }, 400);
      this._updateCard(a, prog[a]);
      this._updateCard(b, prog[b]);
      Renderer.renderDiagram(a, prog[a]);
      Renderer.renderDiagram(b, prog[b]);
    }
  },

  _cancelSwap() {
    if (this._swapSourceIdx !== null) {
      document.getElementById(`card-${this._swapSourceIdx}`)?.classList.remove('swap-source');
    }
    document.querySelectorAll('.chord-card').forEach(c => {
      c.classList.remove('swap-source', 'swap-target');
    });
    this._swapSourceIdx = null;
  },

  // ── Fretboard ───────────────────────────
  _bindFretboard() {
    const s = this._state;

    document.querySelectorAll('.fb-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.fb-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        s.fretboardView = btn.dataset.tab;
        Renderer.renderFretboard();
      });
    });

    document.querySelectorAll('.fb-subtab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.fb-subtab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        s.fretboardSub = btn.dataset.subtab;
        Renderer.renderFretboard();
      });
    });

    document.getElementById('fb-toggle-interval')?.addEventListener('click', () => {
      s.displayMode = 'interval';
      document.getElementById('fb-toggle-interval').classList.add('active');
      document.getElementById('fb-toggle-note').classList.remove('active');
      Renderer.renderFretboard();
    });

    document.getElementById('fb-toggle-note')?.addEventListener('click', () => {
      s.displayMode = 'note';
      document.getElementById('fb-toggle-note').classList.add('active');
      document.getElementById('fb-toggle-interval').classList.remove('active');
      Renderer.renderFretboard();
    });
  },

  // ── Mood chips ──────────────────────────
  _bindMood() {
    document.getElementById('mood-chips')?.addEventListener('click', e => {
      const chip = e.target.closest('.mood-chip');
      if (!chip) return;

      const s = this._state;
      s.mood = chip.dataset.mood;

      document.querySelectorAll('.mood-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');

      const moodData = s._data.moods?.[s.mood];
      if (moodData) {
        s.tempo = moodData.defaultBPM;
        s.groove = moodData.preferredGroove || s.groove;
        this._updateTempoDisplay();
        this._updateGrooveSelect();
        this._updatePatternLabel();
      }

      this._generate();
    });
  },

  // ── Aggiorna cards nel DOM ───────────────
  updateCards() {
    const { progression } = this._state;
    const grid = document.getElementById('cards-grid');
    if (!grid) return;

    grid.className = `cards-grid length-${progression.length}`;

    // Rimuovi card in eccesso
    let existing = grid.querySelectorAll('.chord-card');
    for (let i = existing.length - 1; i >= progression.length; i--) {
      existing[i].remove();
    }

    // Aggiungi card mancanti
    existing = grid.querySelectorAll('.chord-card');
    for (let i = existing.length; i < progression.length; i++) {
      grid.appendChild(this._createCardElement(i));
    }

    // Aggiorna tutte le card
    progression.forEach((chord, i) => {
      this._updateCard(i, chord);
    });
  },

  _createCardElement(index) {
    const div = document.createElement('div');
    div.className = 'chord-card';
    div.id = `card-${index}`;
    div.dataset.index = index;
    div.innerHTML = `
      <div class="card-header">
        <span class="card-function"></span>
        <span class="card-shape-badge"></span>
      </div>
      <div class="card-chord-name">
        <span class="chord-name-text" id="chord-name-${index}"></span>
        <button class="chord-name-arrow" title="Cambia accordo">&#8964;</button>
      </div>
      <div class="card-diagram" id="diagram-${index}"></div>
      <div class="card-footer">
        <button class="btn-lock" id="lock-${index}" title="Blocca accordo">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
            <path d="M7 11V7a5 5 0 0110 0v4"/>
          </svg>
        </button>
        <div class="voicing-nav">
          <button class="btn-voicing-prev" data-index="${index}">&#8249;</button>
          <span class="voicing-count" id="voicing-count-${index}">1 di 1</span>
          <button class="btn-voicing-next" data-index="${index}">&#8250;</button>
        </div>
        <button class="btn-play-chord" data-index="${index}" title="Suona accordo">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <polygon points="5,3 19,12 5,21"/>
          </svg>
        </button>
      </div>
      <button class="btn-menu-card" title="Clicca per scambiare posizione" aria-label="Scambia posizione card">⇄</button>
    `;
    return div;
  },

  _updateCard(index, chord) {
    const card = document.getElementById(`card-${index}`);
    if (!card) return;

    const nameEl = document.getElementById(`chord-name-${index}`);
    if (nameEl) nameEl.textContent = chord.chordName;

    const funcEl = card.querySelector('.card-function');
    if (funcEl) funcEl.textContent = chord.romanName || '';

    this._updateShapeBadge(index, chord);
    this._updateVoicingCount(index, chord);

    const lockBtn = card.querySelector('.btn-lock');
    lockBtn?.classList.toggle('locked', chord.locked);
    card.classList.toggle('locked', chord.locked);
  },

  _updateVoicingCount(index, chord) {
    const el = document.getElementById(`voicing-count-${index}`);
    if (el) {
      const total = chord.voicings?.length || 1;
      const cur   = (chord.voicingIndex || 0) + 1;
      el.textContent = `${cur} di ${total}`;
    }
  },

  _updateShapeBadge(index, chord) {
    const card = document.getElementById(`card-${index}`);
    const badge = card?.querySelector('.card-shape-badge');
    if (!badge) return;
    const shape = chord.voicings?.[chord.voicingIndex];
    badge.textContent = shape ? Chords.getShapeBadge(shape) : '';
  },

  // ── Aggiorna controlli UI ────────────────
  updateControls() {
    const s = this._state;
    this._updateTempoDisplay();
    this._updatePatternLabel();
    this._updateKeyTitle();
    this._syncSelects();
  },

  _updateTempoDisplay() {
    const s = this._state;
    const display = document.getElementById('tempo-display');
    if (display) display.textContent = s.tempo;
    const slider = document.getElementById('slider-tempo');
    if (slider) {
      slider.value = s.tempo;
      const pct = ((s.tempo - 40) / (220 - 40)) * 100;
      slider.style.background = `linear-gradient(to right, var(--accent) 0%, var(--accent) ${pct}%, var(--ink-faint) ${pct}%)`;
    }
  },

  _updatePatternLabel() {
    const s = this._state;
    const grooveData = s._data.grooves?.[s.groove];
    const el = document.getElementById('pattern-display');
    if (el) el.textContent = grooveData?.patternLabel || '–';
  },

  _updateGrooveSelect() {
    const s = this._state;
    const sel = document.getElementById('sel-groove');
    if (sel) sel.value = s.groove;
  },

  _updateKeyTitle() {
    const s = this._state;
    const Engine2 = window.CapriceApp?._engine || Engine;
    const modeLabel = Engine2?.getModeLabel?.(s.resolvedMode) || s.resolvedMode;
    const el = document.getElementById('key-title');
    if (el) el.textContent = `${s.key} ${modeLabel}`;
  },

  _syncSelects() {
    const s = this._state;
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    };
    set('sel-key',    s.key);
    set('sel-mode',   s.mode);
    set('sel-style',  s.style);
    set('sel-groove', s.groove);
    set('sel-guitar', s.guitar);
    set('sel-metro',  s.metro);
  },

  _setPlayIcon(playing) {
    const btn = document.getElementById('btn-play');
    if (!btn) return;
    const playIcon = btn.querySelector('.icon-play');
    const stopIcon = btn.querySelector('.icon-stop');
    if (playIcon) playIcon.style.display = playing ? 'none' : 'block';
    if (stopIcon) stopIcon.style.display = playing ? 'block' : 'none';
    btn.classList.toggle('playing', playing);
  },

  _animateCards() {
    document.querySelectorAll('.chord-card').forEach(card => {
      card.classList.remove('animating');
      void card.offsetWidth;
      card.classList.add('animating');
    });
  },
};
