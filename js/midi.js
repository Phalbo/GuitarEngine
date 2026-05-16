/**
 * midi.js — Export MIDI
 * Usa MidiWriterJS (caricato come UMD globale)
 */

const OPEN_NOTES_MIDI = [40, 45, 50, 55, 59, 64];
const PPQ = 128; // Pulse per quarter note (default MidiWriterJS)

export const MidiExport = {

  download(state) {
    if (!window.MidiWriter) {
      alert('MidiWriterJS non disponibile.');
      return;
    }

    try {
      const track = new window.MidiWriter.Track();
      track.setTempo(state.tempo || 80);
      track.addEvent(new window.MidiWriter.ProgramChangeEvent({ instrument: 25 }));

      const prog  = state.progression;
      const groove = state._data?.grooves?.[state.groove];

      if (state.rhythmEnabled && groove?.beats?.length) {
        // Export con groove ritmico
        const beatsPerChord = 4;
        const chordTicks    = beatsPerChord * PPQ;

        prog.forEach((chord, chordIdx) => {
          const midiNotes = this._chordToMidi(chord);
          if (!midiNotes.length) return;
          const chordStartTick = chordIdx * chordTicks;

          groove.beats.forEach(beat => {
            const startTick    = chordStartTick + Math.round((beat.beat - 1) * PPQ);
            const durationTicks = Math.round((beat.duration || 0.5) * PPQ);
            track.addEvent(new window.MidiWriter.NoteEvent({
              pitch:      midiNotes,
              startTick,
              duration:   'T' + durationTicks,
              velocity:   beat.velocity || 80,
              sequential: false,
            }));
          });
        });
      } else {
        // Export statico: un accordo per misura
        prog.forEach((chord) => {
          const midiNotes = this._chordToMidi(chord);
          if (!midiNotes.length) return;
          track.addEvent(new window.MidiWriter.NoteEvent({
            pitch:    midiNotes,
            duration: '1',
            velocity: 80,
            sequential: false,
          }));
        });
      }

      const write  = new window.MidiWriter.Writer(track);
      const base64 = write.base64();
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

  _chordToMidi(chord) {
    const voicings = chord.voicings || [];
    const shape = voicings[chord.voicingIndex] || voicings[0];

    if (shape?.midi?.length) return shape.midi;

    if (shape?.frets?.length) {
      const notes = [];
      shape.frets.forEach((fret, stringIdx) => {
        if (fret === -1) return;
        notes.push(OPEN_NOTES_MIDI[stringIdx] + fret);
      });
      if (notes.length) return notes;
    }

    return this._fallbackMidi(chord.chordName);
  },

  _fallbackMidi(chordName) {
    const NOTE_MIDI = {
      'C':60,'C#':61,'Db':61,'D':62,'D#':63,'Eb':63,
      'E':64,'F':65,'F#':66,'Gb':66,'G':67,'G#':68,
      'Ab':68,'A':69,'A#':70,'Bb':70,'B':71,
    };
    const m = chordName.match(/^([A-G][#b]?)(.*)/)
    if (!m) return [60,64,67];
    const root = NOTE_MIDI[m[1]] || 60;
    const type = m[2] || '';
    const isMinor = type.startsWith('m') && !type.startsWith('maj');
    const third = isMinor ? root + 3 : root + 4;
    const fifth  = root + 7;
    const notes  = [root - 12, root, third, fifth];
    if (type.includes('7') && !type.includes('maj7')) notes.push(root + 10);
    if (type.includes('maj7')) notes.push(root + 11);
    return notes;
  },
};
