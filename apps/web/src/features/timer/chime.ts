/** Seconds the chime rings for. */
export const chimeLength = 0.92;

/** Two soft notes. */
export function strike(audio: BaseAudioContext) {
  [660, 880].forEach((pitch, i) => {
    const at = audio.currentTime + i * 0.22;
    const note = audio.createOscillator();
    const volume = audio.createGain();
    note.frequency.value = pitch;
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(0.2, at + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.7);
    note.connect(volume).connect(audio.destination);
    note.start(at);
    note.stop(at + 0.7);
  });
}

/** Browsers allow sound only once the page has been used. */
export function chime() {
  if (!navigator.userActivation?.hasBeenActive) return;
  const audio = new AudioContext();
  strike(audio);
  setTimeout(() => void audio.close(), chimeLength * 1000 + 500);
}
