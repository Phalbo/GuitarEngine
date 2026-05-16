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
import { Sections }   from './sections.js';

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
  displayMode:   'interval',
  fretboardView: 'scale',
  fretboardSub:  'mode',
  cagedForm:     'C',
  isPlaying:     false,
  rhythmEnabled: false,
  chordsEnabled: true,

  progression: [],
  sections:    [],
  resolvedMode: 'Ionian',

  _data: {
    moods: null, progressions: null,
    styles: null, grooves: null, voicings: null, sections: null,
  },

  _lastMoodBPM: null,
};

// ── Caricamento JSON ─────────────────────────
async function loadData() {
  const files = ['moods','progressions','styles','grooves','voicings','sections'];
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
  await loadData();

  await Chords.init(AppState);

  Engine.init(AppState);
  Renderer.init(AppState);
  Playback.init(AppState);

  window.CapriceApp = { AppState, generate, render, _engine: Engine, _playback: Playback };

  UI.init(AppState);
  Sections.init(AppState);

  await generate();
}

// ── Genera progressione ──────────────────────
export async function generate() {
  AppState.resolvedMode = Engine.resolveMode();

  const degrees = Engine.generateProgression();
  const targetLen = degrees.length;

  while (AppState.progression.length < targetLen) {
    AppState.progression.push({ degree: 1, chordName: 'C', chordType: 'maj', voicingIndex: 0, voicings: [], locked: false });
  }
  AppState.progression = AppState.progression.slice(0, targetLen);

  degrees.forEach((deg, i) => {
    if (!AppState.progression[i]?.locked) {
      const chord = Engine.buildChord(deg, AppState.resolvedMode);
      const voicings = Chords.getVoicings(chord.chordName, chord.chordType);
      AppState.progression[i] = { ...chord, voicingIndex: 0, voicings, locked: false };
    }
  });

  const moodData = AppState._data.moods?.[AppState.mood];
  if (moodData) {
    if (!AppState._lastMoodBPM || AppState.tempo === AppState._lastMoodBPM) {
      AppState.tempo = moodData.defaultBPM;
    }
    AppState._lastMoodBPM = moodData.defaultBPM;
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
