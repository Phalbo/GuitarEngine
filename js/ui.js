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
  _swapSourceIdx: null,   // indice card selezionata per swap

  init(state) {
    this._state = state;

    // Recupera funzioni globali (iniettate da app.js)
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

    // Tonalità
    document.getElementById('sel-key')?.addEventListener('change', e => {
      s.key = e.target.value;
      this._generate();
    });

    // Modo
    document.getElementById('sel-mode')?.addEventListener('change', e => {
      s.mode = e.target.value;
      this._generate();
    });

    // Stile
    document.getElementById('sel-style')?.addEventListener('change', e => {
      s.style = e.target.value;
      this._generate();
    });

    // Metro
    document.getElementById('sel-metro')?.addEventListener('change', e => {
      s.metro = e.target.value;
    });

    // Groove
    document.getElementById('sel-groove')?.addEventListener('change', e => {
      s.groove = e.target.value;
      this._updatePatternLabel();
    });

    // Chitarra
    document.getElementById('sel-guitar')?.addEventListener('change', e => {
      s.guitar = e.target.value;
    });

    // Tempo slider
    const slider = document.getElementById('slider-tempo');
    if (slider) {
      slider.addEventListener('input', e => {
        s.tempo = parseInt(e.target.value);
        this._updateTempoDisplay();
        Playback.setTempo(s.tempo);
      });
    }

    // Chord chips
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
      // Rigenera voicing per tutti gli accordi non locked
      s.progression.forEach((chord, i) => {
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

    // Genera
    document.getElementById('btn-generate')?.addEventListener('click', () => {
      this._animateCards();
      this._generate();
    });

    // Toggle Ritmo
    document.getElementById('btn-rhythm')?.addEventListener('click', e => {
      s.rhythmEnabled = !s.rhythmEnabled;
      e.currentTarget.classList.toggle('active', s.rhythmEnabled);
      e.currentTarget.dataset.active = s.rhythmEnabled;
    });

    // Toggle Accordi
    document.getElementById('btn-chords-toggle')?.addEventListener('click', e => {
      s.chordsEnabled = !s.chordsEnabled;
      e.currentTarget.classList.toggle('active', s.chordsEnabled);
      e.currentTarget.dataset.active = s.chordsEnabled;
    });

    // Play/Stop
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

    // Ripristina
    document.getElementById('btn-reset')?.addEventListener('click', () => {
      Playback.stop();
      s.isPlaying = false;
      this._setPlayIcon(false);
      // Sblocca tutti
      s.progression.forEach(c => c.locked = false);
      this._generate();
    });

    // MIDI export
    document.getElementById('btn-midi')?.addEventListener('click', () => {
      MidiExport.download(s);
    });
  },

  // ── Cards ───────────────────────────────
  _bindCards() {
    const grid = document.getElementById('cards-grid');
    if (!grid) return;

    // Delegazione eventi sulla griglia
    grid.addEventListener('click', e => {
      const s = this._state;

      // Lock
      const lockBtn = e.target.closest('.btn-lock');
      if (lockBtn) {
        const card = lockBtn.closest('.chord-card');
        const idx  = parseInt(card.dataset.index);
        s.progression[idx].locked = !s.progression[idx].locked;
        lockBtn.classList.toggle('locked', s.progression[idx].locked);
        card.classList.toggle('locked', s.progression[idx].locked);
        return;
      }

      // Voicing prev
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

      // Voicing next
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

      // Play singolo accordo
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

      // Swap / riordino card con click-to-swap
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
      // Prima selezione: segna come sorgente
      this._swapSourceIdx = idx;
      document.getElementById(`card-${idx}`)?.classList.add('swap-source');
      // Aggiungi classe target alle altre card
      const len = this._state.progression.length;
      for (let i = 0; i < len; i++) {
        if (i !== idx) {
          document.getElementById(`card-${i}`)?.classList.add('swap-target');
        }
      }
    } else if (this._swapSourceIdx === idx) {
      // Click sulla stessa card: annulla
      this._cancelSwap();
    } else {
      // Seconda selezione: esegui swap
      const a = this._swapSourceIdx;
      const b = idx;
      const prog = this._state.progression;
      // Scambia in AppState
      [prog[a], prog[b]] = [prog[b], prog[a]];
      this._cancelSwap();
      // Flash feedback
      const cardA = document.getElementById(`card-${a}`);
      const cardB = document.getElementById(`card-${b}`);
      cardA?.classList.add('swap-flash');
      cardB?.classList.add('swap-flash');
      setTimeout(() => {
        cardA?.classList.remove('swap-flash');
        cardB?.classList.remove('swap-flash');
      }, 400);
      // Re-render solo le due card coinvolte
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

    // Tab Scala / Accordi
    document.querySelectorAll('.fb-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.fb-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        s.fretboardView = btn.dataset.tab;
        Renderer.renderFretboard();
      });
    });

    // Subtabs Modo / Pentatonica / Forme
    document.querySelectorAll('.fb-subtab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.fb-subtab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        s.fretboardSub = btn.dataset.subtab;
        Renderer.renderFretboard();
      });
    });

    // Toggle Intervalli / Nota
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

      // Aggiorna UI chip
      document.querySelectorAll('.mood-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');

      // Sync BPM e groove dal mood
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

    // Gestisci numero cards (3/4/6)
    const grid = document.getElementById('cards-grid');
    if (grid) {
      grid.className = `cards-grid length-${progression.length}`;
    }

    // Aggiorna ogni card esistente
    progression.forEach((chord, i) => {
      this._updateCard(i, chord);
    });
  },

  _updateCard(index, chord) {
    const card = document.getElementById(`card-${index}`);
    if (!card) return;

    // Nome accordo
    const nameEl = document.getElementById(`chord-name-${index}`);
    if (nameEl) nameEl.textContent = chord.chordName;

    // Funzione armonica
    const funcEl = card.querySelector('.card-function');
    if (funcEl) funcEl.textContent = chord.romanName || '';

    // Badge forma
    const shape = chord.voicings?.[chord.voicingIndex];
    this._updateShapeBadge(index, chord);

    // Contatore voicing
    this._updateVoicingCount(index, chord);

    // Lock state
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

  // ── Play icon toggle ─────────────────────
  _setPlayIcon(playing) {
    const btn = document.getElementById('btn-play');
    if (!btn) return;
    const playIcon = btn.querySelector('.icon-play');
    const stopIcon = btn.querySelector('.icon-stop');
    if (playIcon) playIcon.style.display = playing ? 'none' : 'block';
    if (stopIcon) stopIcon.style.display = playing ? 'block' : 'none';
    btn.classList.toggle('playing', playing);
  },

  // ── Animazione carte ─────────────────────
  _animateCards() {
    document.querySelectorAll('.chord-card').forEach(card => {
      card.classList.remove('animating');
      void card.offsetWidth; // reflow
      card.classList.add('animating');
    });
  },
};
