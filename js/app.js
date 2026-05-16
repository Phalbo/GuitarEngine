/**
 * CapriceEngine Guitar-First
 * app.js — stato globale, bootstrap, orchestrazione
 */

import { Engine }     from './engine.js';
import { Chords }     from './chords.js';
import { Renderer }   from './renderer.js';
import { Playback }   from './playback.js';
import { MidiExport } from './midi.js';
import { UI }         from './ui.js';

// ── Stato globale ────────────────────────────
export const AppState = {
  key:           'C',
  mode:          'Auto',
  mood:          'warm',
  style:         'Auto',
  tempo:         78,
  groove:        'medium_strum',
  guitar:        'standard',
  metro:         '4/4',
  chordOptions:  ['open', 'barre'],
  displayMode:   'interval',   // 'interval' | 'note'
  fretboardView: 'scale',
  fretboardSub:  'mode',       // 'mode' | 'pentatonic' | 'forms'
  isPlaying:     false,
  rhythmEnabled: false,
  chordsEnabled: true,

  progression: [],
  resolvedMode: 'Ionian',

  _data: {
    moods: null, progressions: null,
    styles: null, grooves: null, voicings: null,
  },

  _lastMoodBPM: null,
};

// ── Caricamento JSON ─────────────────────────
async function loadData() {
  const files = ['moods','progressions','styles','grooves','voicings'];
  await Promise.all(files.map(async name => {
    try {
      const r = await fetch(`data/${name}.json`);
      AppState._data[name] = await r.json();
    } catch(e) {
      console.error(`Errore ${name}.json`, e);
    }
  }));
}

// ── Bootstrap ────────────────────────────────
async function init() {
  // Carica JSON dati
  await loadData();

  // Chords.init è async (carica guitar.json)
  await Chords.init(AppState);

  // Inizializza altri moduli (sincroni)
  Engine.init(AppState);
  Renderer.init(AppState);
  Playback.init(AppState);

  // Esponi globale prima di UI.init (UI lo usa)
  window.CapriceApp = { AppState, generate, render, _engine: Engine };

  UI.init(AppState);

  // Prima generazione
  await generate();
}

// ── Genera progressione ──────────────────────
export async function generate() {
  // Risolvi modo effettivo
  AppState.resolvedMode = Engine.resolveMode();

  // Genera gradi
  const degrees = Engine.generateProgression();

  // Espandi/contrai progressione alla lunghezza giusta
  const targetLen = degrees.length;

  // Preserva accordi locked
  while (AppState.progression.length < targetLen) {
    AppState.progression.push({ degree: 1, chordName: 'C', chordType: 'maj', voicingIndex: 0, voicings: [], locked: false });
  }
  AppState.progression = AppState.progression.slice(0, targetLen);

  // Aggiorna accordi non locked
  degrees.forEach((deg, i) => {
    if (!AppState.progression[i]?.locked) {
      const chord = Engine.buildChord(deg, AppState.resolvedMode);
      const voicings = Chords.getVoicings(chord.chordName, chord.chordType);
      AppState.progression[i] = { ...chord, voicingIndex: 0, voicings, locked: false };
    }
  });

  // Sync BPM dal mood
  const moodData = AppState._data.moods?.[AppState.mood];
  if (moodData) {
    if (!AppState._lastMoodBPM || AppState.tempo === AppState._lastMoodBPM) {
      AppState.tempo = moodData.defaultBPM;
    }
    AppState._lastMoodBPM = moodData.defaultBPM;
    // Sync groove
    if (moodData.preferredGroove) {
      AppState.groove = moodData.preferredGroove;
    }
  }

  render();
}

// ── Render globale ───────────────────────────
export function render() {
  UI.updateControls();
  UI.updateCards();
  Renderer.renderFretboard();
  Renderer.renderAllDiagrams();
}

// ── Avvia ────────────────────────────────────
window.addEventListener('DOMContentLoaded', init);
