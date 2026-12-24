// The music, as written down: a tune for each time of day, one for the bosses and one for the menus.
// Melodies are strings of eighth notes, a bar between bars: "B4" starts a note, "." holds it, "-" is a rest.

export type Groove = "barn" | "stroll" | "tiptoe" | "gallop" | "porch";
export type Voice =
  | "fiddle"
  | "clarinet"
  | "flute"
  | "accordion"
  | "banjo"
  | "guitar"
  | "box"
  | "bass"
  | "chick"
  | "strum"
  | "kick"
  | "snare"
  | "brush"
  | "hat"
  | "shaker"
  | "block"
  | "bok";

export interface Note {
  midi: number;
  /** In eighths. */
  len: number;
}

export interface Chord {
  /** Pitch classes, 0 to 11. */
  root: number;
  tones: number[];
}

export interface Section {
  /** Two to a bar. */
  chords: Chord[];
  /** The tune, and what answers it. One entry for each eighth. */
  lead: (Note | null)[];
  reply: (Note | null)[];
}

export interface Tune {
  bpm: number;
  /** How late every off-beat comes, as a share of an eighth. */
  swing: number;
  groove: Groove;
  /** Evens the tunes out against each other: with the full band, and with only the quiet pair. */
  trim: number;
  calmTrim: number;
  /** The pitch classes of the key. */
  key: number[];
  /** Who plays between rounds, and the pairs who take turns during them. */
  calm: [Voice, Voice];
  bands: [Voice, Voice][];
  /** The order the sections go in, and which of the bands plays each. */
  form: [section: string, band: number][];
  sections: Record<string, Section>;
}

/** Eighths in a section: eight bars of eight. */
export const SECTION = 64;

const SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** The pitch class of a note's name: "F#" is 6. */
const pitchClass = (name: string): number => (SEMITONE[name[0]] + (name[1] === "#" ? 1 : name[1] === "b" ? 11 : 0)) % 12;
const CHORDS: Record<string, number[]> = { "": [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10] };

function chord(name: string): Chord {
  const [, note, kind] = /^([A-G][b#]?)(m|7|)$/.exec(name)!;
  const root = pitchClass(note);
  return { root, tones: CHORDS[kind].map((semi) => (root + semi) % 12) };
}

/** Reads a line of melody. */
function melody(line: string): (Note | null)[] {
  const out: (Note | null)[] = [];
  let held: Note | null = null;
  for (const token of line.replace(/\|/g, " ").trim().split(/\s+/)) {
    if (token === "." && held) held.len++;
    if (token === "." || token === "-") {
      if (token === "-") held = null;
      out.push(null);
      continue;
    }
    const [, note, octave] = /^([A-G][b#]?)(\d)$/.exec(token)!;
    held = { midi: pitchClass(note) + 12 * (Number(octave) + 1), len: 1 };
    out.push(held);
  }
  return out;
}

function section(chords: string, lead: string, reply: string): Section {
  return {
    chords: chords.split("|").flatMap((bar) => {
      const [first, second = first] = bar.trim().split(/\s+/);
      return [chord(first), chord(second)];
    }),
    lead: melody(lead),
    reply: melody(reply),
  };
}

const scale = (root: string, minor: boolean = false): number[] =>
  (minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map((semi) => (pitchClass(root) + semi) % 12);

/** A bar with nothing in it. */
const REST = "- - - - - - - -";

export const TUNES = {
  day: {
    bpm: 126,
    swing: 0.06,
    groove: "barn",
    trim: 0.92,
    calmTrim: 0.95,
    key: scale("G"),
    calm: ["guitar", "box"],
    bands: [
      ["fiddle", "clarinet"],
      ["banjo", "accordion"],
      ["clarinet", "banjo"],
    ],
    form: [
      ["A", 0],
      ["A2", 0],
      ["B", 1],
      ["A2", 1],
      ["C", 2],
      ["B", 0],
      ["A2", 0],
    ],
    sections: {
      A: section(
        "G | C | G | D | G | E7 | Am D7 | G",
        `B4 B4 - D5 . B4 G4 . | C5 C5 - E5 . C5 G4 . | B4 C5 D5 G5 . D5 B4 . | A4 . B4 . A4 . - - |
         B4 B4 - D5 . B4 G4 . | B4 B4 - E5 . D5 B4 . | C5 . E5 . D5 . C5 A4 | B4 . A4 . G4 . - -`,
        `${REST} | ${REST} | ${REST} | - - - - - F#4 A4 C5 |
         ${REST} | ${REST} | ${REST} | - - - - - - D5 D5`,
      ),
      A2: section(
        "G | C | G | D | Em | C Cm | G D7 | G",
        `B4 B4 - D5 . B4 G4 . | C5 C5 - E5 . C5 G4 . | B4 C5 D5 G5 . D5 B4 . | A4 . D5 . A4 . - - |
         G5 G5 - E5 . D5 B4 . | C5 . E5 . Eb5 . C5 . | D5 . B4 . A4 . F#4 . | G4 . - G4 G4 . - -`,
        `${REST} | ${REST} | ${REST} | - - - - - F#4 A4 C5 |
         ${REST} | ${REST} | ${REST} | - - - - - D5 E5 F#5`,
      ),
      B: section(
        "Em | Em | Bm | Bm | C | G | A7 | D7",
        `G5 . F#5 E5 . . B4 . | ${REST} | F#5 . E5 D5 . . B4 . | ${REST} |
         E5 E5 - G5 . E5 C5 . | D5 D5 - B4 . D5 G5 . | C#5 . E5 . G5 . E5 . | F#5 . E5 . D5 . - -`,
        `${REST} | - - E4 G4 B4 . G4 - | ${REST} | - - D4 F#4 B4 . F#4 - |
         ${REST} | ${REST} | ${REST} | - - - - F#4 A4 C5 D5`,
      ),
      C: section(
        "F | C | G | G | F | C | Am | D7",
        `C5 . . . A4 . . . | G4 . . . C5 . . . | D5 . . . . . . . | - - - - - - B4 C5 |
         C5 . . A4 . . F5 . | E5 . . C5 . . G4 . | A4 . B4 . C5 . E5 . | D5 . . . - - - -`,
        `- - F4 A4 - - C5 A4 | - - E4 G4 - - E5 C5 | - - G4 B4 D5 B4 G4 - | D4 . G4 . B4 . - - |
         ${REST} | ${REST} | ${REST} | - - - - D5 C5 A4 F#4`,
      ),
    },
  },
  dusk: {
    bpm: 100,
    swing: 0.3,
    groove: "stroll",
    trim: 0.81,
    calmTrim: 1.29,
    key: scale("F"),
    calm: ["guitar", "box"],
    bands: [
      ["clarinet", "box"],
      ["flute", "guitar"],
      ["accordion", "clarinet"],
    ],
    form: [
      ["A", 0],
      ["A2", 0],
      ["B", 1],
      ["A2", 1],
      ["C", 2],
      ["B", 0],
      ["A2", 0],
    ],
    sections: {
      A: section(
        "F | Dm | Gm | C7 | F | F7 | Bb Bbm | F C7",
        `A4 . . C5 . . A4 . | F4 . A4 . . . - - | Bb4 . . D5 . . Bb4 . | G4 . Bb4 . . . - - |
         A4 . . C5 . . F5 . | Eb5 . . C5 . . A4 . | D5 . F5 . Db5 . Bb4 . | A4 . . . G4 . - -`,
        `${REST} | - - - - - D5 C5 A4 | ${REST} | - - - - - E5 D5 Bb4 |
         ${REST} | ${REST} | ${REST} | - - - - - G4 Bb4 C5`,
      ),
      A2: section(
        "F | Dm | Gm | C7 | F | D7 | Gm C7 | F",
        `A4 . . C5 . . A4 . | F4 . A4 . . . - - | Bb4 . . D5 . . Bb4 . | G4 . Bb4 . . . - - |
         C5 . . A4 . . F4 . | F#4 . A4 . C5 . D5 . | Bb4 . . A4 G4 . E4 . | F4 . . . . . - -`,
        `${REST} | - - - - - D5 C5 A4 | ${REST} | - - - - - E5 D5 Bb4 |
         ${REST} | ${REST} | ${REST} | - - - - C5 A4 C5 F5`,
      ),
      B: section(
        "Bb | C | Am | Dm | Gm | C7 | Eb | C7",
        `F5 . D5 . Bb4 . D5 . | E5 . . . - - - - | E5 . C5 . A4 . C5 . | D5 . . . - - - - |
         D5 . Bb4 . G4 . Bb4 . | C5 . . E5 . . G5 . | G5 . . Eb5 . . Bb4 . | C5 . Bb4 . G4 . - -`,
        `${REST} | - - - - G4 C5 E5 C5 | ${REST} | - - - - F4 A4 D5 A4 |
         ${REST} | ${REST} | ${REST} | - - - - - E4 G4 Bb4`,
      ),
      C: section(
        "F | Eb | Bb | F | F | Eb | Bbm | C7",
        `C5 . A4 F4 . A4 C5 . | Bb4 . G4 Eb4 . G4 Bb4 . | D5 . Bb4 F4 . Bb4 D5 . | C5 . . . . . - - |
         F5 . C5 A4 . C5 F5 . | G5 . Eb5 Bb4 . Eb5 G5 . | F5 . Db5 . Bb4 . Db5 . | E5 . . C5 . . - -`,
        `${REST} | ${REST} | ${REST} | - - F4 . A4 . C5 . |
         ${REST} | ${REST} | ${REST} | - - - - - - G4 E4`,
      ),
    },
  },
  night: {
    bpm: 108,
    swing: 0.14,
    groove: "tiptoe",
    trim: 1.26,
    calmTrim: 0.83,
    key: scale("E", true),
    calm: ["box", "guitar"],
    bands: [
      ["clarinet", "banjo"],
      ["box", "clarinet"],
      ["banjo", "accordion"],
    ],
    form: [
      ["A", 0],
      ["A2", 0],
      ["B", 1],
      ["A2", 1],
      ["C", 0],
      ["B", 2],
      ["A2", 0],
    ],
    sections: {
      A: section(
        "Em | Em | C7 | B7 | Em | Am | F | B7",
        `E4 - G4 - B4 - G4 - | B4 - A#4 B4 - - - - | E4 - G4 - C5 - G4 - | B4 - A4 - F#4 - - - |
         E4 - G4 - B4 - E5 - | C5 - B4 C5 - - - - | A4 - C5 - A4 - F4 - | D#4 - F#4 - B4 - - -`,
        `${REST} | - - - - E4 - D#4 E4 | ${REST} | - - - - - - B3 D#4 |
         ${REST} | - - - - E4 - D#4 E4 | ${REST} | - - - - - - F#4 D#4`,
      ),
      A2: section(
        "Em | Em | C7 | B7 | Am | Em | F#7 B7 | Em",
        `E4 - G4 - B4 - G4 - | B4 - A#4 B4 - - - - | E4 - G4 - C5 - G4 - | B4 - A4 - F#4 - - - |
         C5 - E5 - C5 - A4 - | B4 - E5 - B4 - G4 - | A#4 - C#5 - B4 - A4 - | G4 - F#4 - E4 - - -`,
        `${REST} | - - - - E4 - D#4 E4 | ${REST} | - - - - - - B3 D#4 |
         ${REST} | ${REST} | ${REST} | - - - - - - E4 E4`,
      ),
      B: section(
        "G | D | Am | Em | C | G | F | B7",
        `D5 . . B4 . . G4 . | A4 . . F#4 . . A4 . | C5 . . A4 . . E4 . | G4 . . . - - - - |
         E5 . . C5 . . G4 . | D5 . . B4 . . G4 . | C5 . A4 . F4 . A4 . | B4 . . . - - - -`,
        `${REST} | ${REST} | ${REST} | - - - - B4 - A#4 B4 |
         ${REST} | ${REST} | ${REST} | - - - - D#4 F#4 A4 B4`,
      ),
      C: section(
        "Em | Em | A7 | A7 | C7 | C7 | B7 | B7",
        `B4 - B4 - E5 - - - | ${REST} | C#5 - C#5 - E5 - - - | ${REST} |
         C5 - C5 - E5 - - - | ${REST} | B4 - D#5 - F#5 - D#5 - | A4 - F#4 - D#4 - - -`,
        `${REST} | G4 - G4 - B4 - - - | ${REST} | G4 - G4 - A4 - - - |
         ${REST} | G4 - G4 - Bb4 - - - | ${REST} | - - - - - - B3 B3`,
      ),
    },
  },
  boss: {
    bpm: 148,
    swing: 0,
    groove: "gallop",
    trim: 0.85,
    calmTrim: 0.99,
    key: scale("D", true),
    calm: ["guitar", "banjo"],
    bands: [
      ["fiddle", "accordion"],
      ["clarinet", "banjo"],
      ["accordion", "fiddle"],
    ],
    form: [
      ["A", 0],
      ["A2", 0],
      ["B", 1],
      ["A2", 2],
      ["C", 0],
      ["B", 0],
      ["A2", 0],
    ],
    sections: {
      A: section(
        "Dm | Dm | Bb | A7 | Dm | F | Gm | A7",
        `D4 D4 F4 D4 A4 . F4 . | D4 D4 F4 D4 A4 . D5 . | D5 . Bb4 D5 F5 . D5 . | C#5 . A4 . E4 . - - |
         D4 D4 F4 D4 A4 . F4 . | C5 C5 A4 C5 F5 . C5 . | Bb4 . D5 . G5 . F5 . | E5 . C#5 . A4 . - -`,
        `${REST} | ${REST} | ${REST} | - - - - - A4 C#5 E5 |
         ${REST} | ${REST} | ${REST} | - - - - - - G4 E4`,
      ),
      A2: section(
        "Dm | Dm | Bb | A7 | Gm | Dm | Eb A7 | Dm",
        `D4 D4 F4 D4 A4 . F4 . | D4 D4 F4 D4 A4 . D5 . | D5 . Bb4 D5 F5 . D5 . | C#5 . A4 . E4 . - - |
         D5 D5 Bb4 D5 G5 . D5 . | F5 . D5 . A4 . D5 . | Eb5 . G5 . E5 . C#5 . | D5 . D5 - D4 - - -`,
        `${REST} | ${REST} | ${REST} | - - - - - A4 C#5 E5 |
         ${REST} | ${REST} | ${REST} | - - - - - - A4 A4`,
      ),
      B: section(
        "Bb | C | Am | Dm | Bb | C | F | A7",
        `F5 . . D5 . . Bb4 . | E5 . . C5 . . G4 . | E5 . . C5 . . A4 . | D5 . . . - - - - |
         D5 . . F5 . . Bb5 . | G5 . . E5 . . C5 . | A5 . . F5 . . C5 . | E5 . C#5 . A4 . - -`,
        `${REST} | ${REST} | ${REST} | - - D4 F4 A4 D5 A4 F4 |
         ${REST} | ${REST} | ${REST} | - - - - E4 A4 C#5 E5`,
      ),
      C: section(
        "Dm | Gm | Dm | A7 | Bb | Gm | E7 | A7",
        `A4 - A4 - D5 . - - | ${REST} | A4 - A4 - F5 . D5 . | ${REST} |
         Bb4 - Bb4 - D5 . F5 . | G5 . D5 . Bb4 . D5 . | E5 . G#4 . B4 . D5 . | C#5 . E5 . A5 . - -`,
        `- - - - - - D4 F4 | G4 - G4 - Bb4 . - - | ${REST} | C#5 - C#5 - E5 . C#5 A4 |
         ${REST} | ${REST} | ${REST} | - - - - - - E4 G4`,
      ),
    },
  },
  menu: {
    bpm: 90,
    swing: 0.2,
    groove: "porch",
    trim: 0.91,
    calmTrim: 1.4,
    key: scale("C"),
    calm: ["guitar", "box"],
    bands: [
      ["flute", "box"],
      ["clarinet", "guitar"],
    ],
    form: [
      ["A", 0],
      ["A2", 0],
      ["B", 1],
      ["A2", 0],
    ],
    sections: {
      A: section(
        "C | Am | F | G | C | E7 | F Fm | C G",
        `E4 . G4 . C5 . . . | A4 . . . E4 . - - | F4 . A4 . C5 . . . | B4 . . . G4 . - - |
         E4 . G4 . C5 . E5 . | D5 . . B4 . . G#4 . | A4 . C5 . Ab4 . F4 . | E4 . . . D4 . - -`,
        `${REST} | - - - - - - C5 E5 | ${REST} | - - - - - - D5 B4 |
         ${REST} | ${REST} | ${REST} | - - - - - - G4 B4`,
      ),
      A2: section(
        "C | Am | F | G | F | C | Dm G | C",
        `E4 . G4 . C5 . . . | A4 . . . E4 . - - | F4 . A4 . C5 . . . | B4 . . . G4 . - - |
         A4 . . C5 . . F5 . | E5 . . C5 . . G4 . | F4 . A4 . G4 . B4 . | C5 . . . . . - -`,
        `${REST} | - - - - - - C5 E5 | ${REST} | - - - - - - D5 B4 |
         ${REST} | ${REST} | ${REST} | - - - - E4 G4 C5 -`,
      ),
      B: section(
        "Am | Em | F | C | Dm | Am | D7 | G7",
        `C5 . . E5 . . C5 . | B4 . . . . . - - | A4 . . C5 . . A4 . | G4 . . . . . - - |
         F4 . A4 . D5 . F5 . | E5 . . C5 . . A4 . | F#4 . A4 . C5 . D5 . | B4 . . . . . - -`,
        `${REST} | - - - - E4 G4 B4 G4 | ${REST} | - - - - C4 E4 G4 E4 |
         ${REST} | ${REST} | ${REST} | - - - - G4 B4 D5 F5`,
      ),
    },
  },
} satisfies Record<string, Tune>;

export type TuneName = keyof typeof TUNES;
