const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const KEYBOARD_WHITE_KEYS: Array<{ semi: number; computerKey: string }> = [
  { semi: 0, computerKey: 'a' },
  { semi: 2, computerKey: 's' },
  { semi: 4, computerKey: 'd' },
  { semi: 5, computerKey: 'f' },
  { semi: 7, computerKey: 'g' },
  { semi: 9, computerKey: 'h' },
  { semi: 11, computerKey: 'j' },
  { semi: 12, computerKey: 'k' },
  { semi: 14, computerKey: 'l' },
  { semi: 16, computerKey: ';' },
];

export const KEYBOARD_BLACK_KEYS: Array<{ semi: number; computerKey: string; left: number }> = [
  { semi: 1, computerKey: 'w', left: 7 },
  { semi: 3, computerKey: 'e', left: 17 },
  { semi: 6, computerKey: 't', left: 37 },
  { semi: 8, computerKey: 'y', left: 47 },
  { semi: 10, computerKey: 'u', left: 57 },
  { semi: 13, computerKey: 'o', left: 77 },
  { semi: 15, computerKey: 'p', left: 87 },
];

/** C 基准八度（baseOctave = 4 时，semi = 0 即 C4） */
export function noteFromSemi(baseOctave: number, semi: number): string {
  const midi = 12 * (baseOctave + 1) + semi;
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

export function noteToMidi(note: string): number {
  const match = /^([A-G][#b]?)(-?\d)$/.exec(note);
  if (!match) return 60;
  const [, pitch, octave] = match;
  const base = NOTE_NAMES.indexOf(pitch[0]);
  const accidental = pitch[1] === '#' ? 1 : pitch[1] === 'b' ? -1 : 0;
  return 12 * (Number(octave) + 1) + base + accidental;
}

export function sortNotes(notes: string[]): string[] {
  return [...notes].sort((a, b) => noteToMidi(a) - noteToMidi(b));
}
