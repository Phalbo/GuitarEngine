/**
 * midi.js — Export MIDI
 * Usa MidiWriterJS (caricato come UMD globale via CDN)
 */

const OPEN_NOTES_MIDI = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4 (numeri MIDI)

export const MidiExport = {

  download(state) {
    if (!window.MidiWriter) {
      alert('MidiWriterJS non disponibile. Controlla la connessione CDN.');
      return;
    }

    try {
      const track = new window.MidiWriter.Track();

      // Tempo
      track.setTempo(state.tempo || 80);

      // Signature
      track.addEvent(new window.MidiWriter.ProgramChangeEvent({ instrument: 25 })); // Acoustic Guitar

      const prog = state.progression;
      const bpm  = state.tempo || 80;
      // 1 accordo = 1 misura = 4 beat = 1 intero
      const duration = '1';

      prog.forEach((chord) => {
        const midiNotes = this._chordToMidi(chord);
        if (!midiNotes.length) return;

        track.addEvent(new window.MidiWriter.NoteEvent({
          pitch:    midiNotes,
          duration: duration,
          velocity: 80,
          sequential: false, // accordo simultaneo
        }));
      });

      // Scrivi file
      const write = new window.MidiWriter.Writer(track);
      const base64 = write.base64();

      // Download
      const a = document.createElement('a');
      a.href = 'data:audio/midi;base64,' + base64;
      a.download = `caprice_${state.key}_${state.resolvedMode || 'scale'}.mid`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

    } catch(e) {
      console.error('MIDI export error:', e);
      alert('Errore durante l\'esportazione MIDI: ' + e.message);
    }
  },

  // ── Converte accordo in note MIDI ─────────
  _chordToMidi(chord) {
    const voicings = chord.voicings || [];
    const shape = voicings[chord.voicingIndex] || voicings[0];

    // guitar.json include già i numeri MIDI nella posizione
    if (shape?.midi?.length) {
      return shape.midi;
    }

    // Fallback: calcolo da frets
    if (shape?.frets?.length) {
      const notes = [];
      shape.frets.forEach((fret, stringIdx) => {
        if (fret === -1) return;
        const midiNote = OPEN_NOTES_MIDI[stringIdx] + fret;
        notes.push(midiNote);
      });
      if (notes.length) return notes;
    }

    return this._fallbackMidi(chord.chordName);
  },

  // ── Fallback MIDI da nome accordo ─────────
  _fallbackMidi(chordName) {
    const NOTE_MIDI = {
      'C':60,'C#':61,'Db':61,'D':62,'D#':63,'Eb':63,
      'E':64,'F':65,'F#':66,'Gb':66,'G':67,'G#':68,
      'Ab':68,'A':69,'A#':70,'Bb':70,'B':71,
    };

    const m = chordName.match(/^([A-G][#b]?)(.*)/);
    if (!m) return [60,64,67];

    const root = NOTE_MIDI[m[1]] || 60;
    const type = m[2] || '';
    const isMinor = type.startsWith('m') && !type.startsWith('maj');
    const third = isMinor ? root + 3 : root + 4;
    const fifth = root + 7;

    const notes = [root - 12, root, third, fifth]; // con ottava bassa
    if (type.includes('7') && !type.includes('maj7')) notes.push(root + 10);
    if (type.includes('maj7')) notes.push(root + 11);

    return notes;
  },
};
