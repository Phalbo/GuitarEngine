/**
 * sections.js — Generazione sezioni canzone (Verse/Chorus/Bridge/Pre-Chorus/Outro)
 */

export const Sections = {
  _state: null,

  init(state) {
    this._state = state;
    if (!state.sections) state.sections = [];

    document.querySelectorAll('.btn-add-section').forEach(btn => {
      btn.addEventListener('click', () => {
        this.addSection(btn.dataset.type);
      });
    });
  },

  addSection(type) {
    const s      = this._state;
    const params = s._data.sections?.[type];
    if (!params) return;

    const Engine = window.CapriceApp?._engine;
    if (!Engine) return;

    const chords = params.degrees.map(deg =>
      Engine.buildChord(deg, s.resolvedMode)
    );

    s.sections.push({
      type,
      label: params.label,
      chords,
      bpm: Math.max(40, Math.min(220, (s.tempo || 80) + (params.bpmOffset || 0))),
    });

    this.renderSections();
  },

  removeSection(idx) {
    this._state.sections.splice(idx, 1);
    this.renderSections();
  },

  playSection(idx) {
    const section  = this._state.sections[idx];
    const playback = window.CapriceApp?._playback;
    if (!section || !playback) return;
    playback.playSectionChords(section.chords);
  },

  renderSections() {
    const container = document.getElementById('sections-container');
    if (!container) return;

    container.innerHTML = '';

    this._state.sections.forEach((section, idx) => {
      const block = document.createElement('div');
      block.className = 'section-block';

      const header = document.createElement('div');
      header.className = 'section-header';
      header.innerHTML = `
        <span class="section-label">${section.label}</span>
        <span class="section-bpm">${section.bpm} BPM</span>
        <div class="section-actions">
          <button class="btn-play-section" title="Suona sezione">
            <svg viewBox="0 0 24 24" fill="currentColor" width="12" height="12"><polygon points="5,3 19,12 5,21"/></svg>
          </button>
          <button class="btn-remove-section" title="Elimina sezione">&times;</button>
        </div>
      `;

      const chordRow = document.createElement('div');
      chordRow.className = 'section-chords';
      section.chords.forEach(chord => {
        const mini = document.createElement('div');
        mini.className = 'section-chord-card';
        mini.innerHTML = `
          <div class="section-chord-name">${chord.chordName}</div>
          <div class="section-chord-roman">${chord.romanName || ''}</div>
        `;
        chordRow.appendChild(mini);
      });

      header.querySelector('.btn-play-section').addEventListener('click', () => this.playSection(idx));
      header.querySelector('.btn-remove-section').addEventListener('click', () => this.removeSection(idx));

      block.appendChild(header);
      block.appendChild(chordRow);
      container.appendChild(block);
    });
  },
};
