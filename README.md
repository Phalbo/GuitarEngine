# CapriceEngine — Guitar First

> Workstation armonica leggera per chitarristi. Genera progressioni coerenti, mostra diagrammi SVG degli accordi, esplora scale sulla fretboard, esporta MIDI.

![Version](https://img.shields.io/badge/version-2.1--beta-orange)
![Stack](https://img.shields.io/badge/stack-Vanilla%20JS%20ES6-blue)
![License](https://img.shields.io/badge/license-MIT-green)

---

## Stato corrente (v2.1)

**Beta funzionante.** L'app gira su qualsiasi server HTTP statico senza build step.

---

## Funzionalità implementate e funzionanti

| Feature | Stato | Note |
|---|---|---|
| Generazione progressioni | ✅ | Pesata per mood, stile, modo |
| 12 Mood | ✅ | Con pesi gradi, BPM, estensioni, groove |
| 12 Stili | ✅ | Con mode affinity e degree boost |
| 7 Modi | ✅ | Ionian→Locrian, risoluzione Auto dal mood |
| Progressioni 3 / 4 / 6 accordi | ✅ | Incluse looper-friendly |
| Diagrammi accordi SVG | ✅ | SVGuitar + chords-db reale (70+ voicing/nota) |
| Fret indicator (5fr, 7fr…) | ✅ | Appare sopra il diagramma se baseFret > 1 |
| Navigazione voicing prev/next | ✅ | Contatore "X di N" |
| Lock accordi | ✅ | Blocca singoli accordi prima di rigenerare |
| Swap / riordino card | ✅ | Click su ⇄ per scambiare posizione tra card |
| Badge forma CAGED | ✅ | Approssimato da baseFret |
| Fretboard SVG — scala completa | ✅ | Tutti i tasti, 6 corde |
| Fretboard — pentatonica overlay | ✅ | Toggle subtab Pentatonica |
| Fretboard — intervalli / note | ✅ | Toggle Intervalli / Nota |
| Chip opzioni accordo (Aperti/Barré/Power/Sus/Settime) | ✅ | Filtro voicing in tempo reale |
| Playback audio | ✅ | Web Audio API, synth triangle |
| Groove scheduler | ✅ | Look-ahead preciso, 8 pattern |
| Export MIDI | ✅ | MidiWriterJS, usa midi[] da guitar.json |
| Mood bar | ✅ | Sticky bottom bar |
| Slider tempo | ✅ | Sync BPM dal mood |
| Librerie locali | ✅ | No CDN, tutto in `libs/` |

---

## Funzionalità da completare (roadmap per Claude Code)

### Alta priorità — prossima sessione

**A. Card rendering dinamico (BUG critico)**
Quando la progressione cambia da 4 a 3 o 6 accordi, il DOM ha sempre 4 card fisse. Le card 4 e 5 (per progressioni da 6) non vengono renderizzate perché non esistono nell'HTML. Le progressioni da 3 mostrano una card vuota.

Soluzione: generare le card dinamicamente in `ui.js` tramite `updateCards()` invece di leggerle dal DOM statico. L'HTML deve contenere solo un template o nessuna card iniziale.

File da modificare: `ui.js` → `updateCards()` + `index.html` (rimuovere card statiche).

---

**B. CAGED shapes sulla fretboard (Feature #3)**
Il subtab "Forme" è presente ma non implementato. Deve mostrare le 5 forme CAGED isolate sulla fretboard.

Struttura dati necessaria in `data/` o inline in `renderer.js`:
```javascript
CAGED_SHAPES = {
  C: { intervals: [0,2,4,7,9], fretSpan: [0,3], rootString: 2 },
  A: { intervals: [0,2,4,7,9], fretSpan: [0,4], rootString: 1 },
  G: { intervals: [0,2,4,7,9], fretSpan: [0,4], rootString: 5 },
  E: { intervals: [0,2,4,7,9], fretSpan: [0,4], rootString: 5 },
  D: { intervals: [0,2,4,7,9], fretSpan: [0,4], rootString: 3 },
}
```

File da modificare: `js/renderer.js` → aggiungere `renderCAGED(shape)` chiamato quando `fretboardSub === 'forms'`.

---

**C. Song Section Generation (Feature #4)**
Aggiungere pulsante "+ Sezione" sotto le card che genera una sezione correlata (Verse/Chorus/Bridge/Pre-Chorus/Outro).

Ogni sezione deve avere:
- progressione coerente tonalmente con quella corrente
- phrasing variato (accordi di durata diversa, passing chords)
- nome/label visibile

Struttura dati nuova `data/sections.json`:
```json
{
  "Verse":  { "relativeToChorus": "subdominant", "lengthOptions": [4,6], "tensionLevel": 0.3 },
  "Chorus": { "relativeToChorus": "tonic",       "lengthOptions": [4],   "tensionLevel": 0.7 },
  "Bridge": { "relativeToChorus": "dominant",    "lengthOptions": [4,6], "tensionLevel": 0.9 }
}
```

File nuovi: `js/sections.js`. File da modificare: `index.html` (UI), `app.js` (orchestrazione).

---

**D. Groove + MIDI consistency (Feature #5)**
Il playback usa il groove ma il MIDI export scrive accordi statici.

Architettura proposta — formato groove unificato:
```json
{
  "medium_strum": {
    "steps": [
      { "beat": 1.0, "duration": "8n", "velocity": 110, "dir": "D" },
      { "beat": 1.5, "duration": "8n", "velocity": 85,  "dir": "U" },
      { "beat": 2.0, "duration": "4n", "velocity": 100, "dir": "D" }
    ],
    "humanize": 0.015
  }
}
```

Il campo `beat` usa notazione 1-based con decimali per i sedicesimi (1.0, 1.25, 1.5, 1.75...).
`humanize` è il jitter massimo in secondi applicato casualmente al timing.

Entrambi `playback.js` e `midi.js` devono leggere gli stessi `steps`. Il MIDI deve convertire `beat` in ticks MIDI usando PPQ del file.

File da modificare: `data/grooves.json`, `js/playback.js`, `js/midi.js`.

---

**E. Interattività fretboard**
Click sulle note della fretboard per sentirle (Web Audio, singola nota). Hover con highlight.

File da modificare: `js/renderer.js` → aggiungere event listener sugli elementi `.fb-note` nel loop di rendering.

---

### Media priorità

- [ ] **Metronomo click** — aggiungere oscillatore click nel playback scheduler quando `rhythmEnabled`
- [ ] **Dropdown cambio accordo** — il `∨` sul nome accordo apre un picker con accordi alternativi dello stesso grado
- [ ] **Condividi/Salva** — serializza progressione in URL hash o localStorage
- [ ] **Tuning alternativo** — drop D, open D, DADGAD (cambia OPEN_NOTES in renderer + playback)
- [ ] **Badge CAGED preciso** — attualmente è calcolato da baseFret, usare invece la forma CAGED reale

### Bassa priorità

- [ ] **Audio samples** — sostituire synth triangle con campioni reali (Tone.js sampler o AudioBuffer)
- [ ] **Export PNG/PDF** — screenshot delle card via html2canvas
- [ ] **Cronologia progressioni** — ultimi N stati in localStorage
- [ ] **Responsive mobile** — il layout è desktop-first, serve media query per mobile

---

## Stack tecnico

| Componente | Tecnologia | File |
|---|---|---|
| UI | HTML5 + CSS3 Vanilla | `index.html`, `css/` |
| Logica | JavaScript ES6 Modules | `js/` |
| Teoria musicale | Tonal.js | `libs/tonal.min.js` |
| Diagrammi accordi | SVGuitar | `libs/svguitar.umd.js` |
| Database diteggiature | chords-db | `libs/guitar.json` |
| Export MIDI | MidiWriterJS | `libs/midiwriter.js` |
| Audio | Web Audio API | Nativa browser |

### Globals esposti dalle librerie
```javascript
window.Tonal.Note.transpose(note, interval)
window.Tonal.Interval.fromSemitones(n)
window.Tonal.Scale.get('C major')
window.Tonal.Chord.get('Cmaj7')

window.svguitar.SVGuitarChord  // costruttore

window.MidiWriter.Track
window.MidiWriter.NoteEvent
window.MidiWriter.Writer
```

---

## Struttura file

```
caprice-guitar/
│
├── index.html                  ← Entry point — card statiche (da rendere dinamiche, vedi BUG A)
│
├── css/
│   ├── main.css                ← Variables CSS, reset, layout globale
│   ├── controls.css            ← Header, transport bar, chip, mood bar
│   ├── cards.css               ← Grid accordi, card, fret indicator, swap states
│   └── fretboard.css           ← Sezione fretboard, SVG styling
│
├── js/
│   ├── app.js                  ← Bootstrap async, AppState, orchestrazione
│   ├── engine.js               ← Motore armonico: scale, progressioni, gradi, Tonal.js
│   ├── chords.js               ← Lookup guitar.json, conversione barres, filtro opzioni
│   ├── renderer.js             ← SVGuitar diagrammi + fretboard SVG + fret indicator
│   ├── playback.js             ← Web Audio API, groove scheduler look-ahead
│   ├── midi.js                 ← Export MidiWriterJS
│   └── ui.js                   ← DOM binding, eventi, swap card, aggiornamento card
│
├── data/
│   ├── moods.json              ← 12 mood: pesi gradi, BPM, estensioni, groove preferito
│   ├── progressions.json       ← Template per modo (3/4/6 accordi), peso, looperFriendly
│   ├── styles.json             ← 12 stili: modeAffinity, degreeBoost, tempoRange
│   ├── grooves.json            ← 8 pattern ritmici: 16 step, dir D/U, velocity
│   └── voicings.json           ← Preferenze voicing per tipo accordo e mood
│
└── libs/
    ├── tonal.min.js
    ├── svguitar.umd.js
    ├── midiwriter.js
    └── guitar.json             ← ~370KB, 70+ voicing per nota
```

---

## Architettura AppState

```javascript
AppState = {
  key:           'C',
  mode:          'Auto',         // 'Auto' = il mood sceglie
  mood:          'warm',
  style:         'Auto',
  tempo:         78,
  groove:        'medium_strum',
  chordOptions:  ['open','barre'],

  progression: [
    {
      degree:       1,
      root:         'C',
      chordName:    'Cmaj7',
      chordType:    'maj7',
      romanName:    'I – Tonica',
      voicingIndex: 0,
      voicings:     [ /* shape normalizzate da chords.js */ ],
      locked:       false,
    }
  ],

  resolvedMode: 'Ionian',
  _data: { moods, progressions, styles, grooves, voicings },
}
```

Ogni modifica ad AppState deve essere seguita da `window.CapriceApp.render()` o `window.CapriceApp.generate()`.

---

## Formato shape normalizzata (output di chords.js)

```javascript
{
  frets:    [-1, 3, 2, 0, 1, 0],  // [E,A,D,G,B,e], -1=muto, 0=vuota
  fingers:  [0, 3, 2, 0, 1, 0],
  baseFret: 1,
  barres: [                         // già convertiti per SVGuitar
    { fromString: 6, toString: 1, fret: 1 }
  ],
  midi:   [48, 52, 55, 60, 64],    // da guitar.json, usati da playback e MIDI export
  label:  'BARRÉ FORMA E',
}
```

Il campo `midi[]` è la fonte di verità per audio e MIDI. Non ricalcolare da `frets` se `midi` è presente.

---

## Come avviare

Richiede `http://` — non funziona da `file://` per via dei `fetch()`.

```bash
# Python
python3 -m http.server 8080

# Node.js
npx serve .
```

Per GitHub Pages: push su `main`, abilitare Pages da Settings → branch `main` → `/root`.

---

## Conversione barres guitar.json → SVGuitar

`guitar.json` usa `barres: [1]` (array di interi = fret relativo).
SVGuitar vuole `{ fromString, toString, fret }`.

La conversione è in `chords.js._convertBarres()`:
- `frets[0]` = stringa 6 (E bassa) → `stringNum = 6 - 0 = 6`
- `frets[5]` = stringa 1 (e alta)  → `stringNum = 6 - 5 = 1`
- `fromString` = max dei numeri stringa con quel fret value
- `toString`   = min dei numeri stringa con quel fret value

Se i diagrammi barré appaiono sbagliati, controllare questa funzione per prima.

---

*Sviluppato con Claude (Anthropic) — sessioni di progettazione e codifica assistita da AI.*
