import { SECTION, type Chord, type Tune, type Voice } from "./tunes";

// Turns a tune into what each player does on each eighth: the bass, the strumming and the drums
// come from the groove, and the melody goes to whichever pair of instruments has this section.

/** One note for one instrument. */
export interface Hit {
  voice: Voice;
  midi: number;
  /** How far into the eighth it starts. */
  at: number;
  /** In eighths. */
  len: number;
  /** How hard, from 0 to 1. */
  vel: number;
  /** For a strum: all the notes of it. */
  notes?: number[];
}

/** Eighths in a tune, once through. */
export const lengthOf = (tune: Tune): number => tune.form.length * SECTION;

/** The lowest note of a pitch class that is not below `floor`. */
const above = (pitch: number, floor: number): number => floor + ((((pitch - floor) % 12) + 12) % 12);

/** Three notes of a chord, close together. */
function voicing(chord: Chord): number[] {
  const [root, third, fifth, top = fifth] = chord.tones;
  return [root, third, top].map((tone) => above(tone, 55)).sort((a, b) => a - b);
}

/** The chord's next note down from a third below the tune, for the second instrument to sing along on. */
function harmony(midi: number, chord: Chord): number {
  let m = midi - 3;
  while (!chord.tones.includes(((m % 12) + 12) % 12)) m--;
  return m;
}

/** Everything played on one eighth. `energy` is 0 between rounds and 1 during them. */
export function arrange(tune: Tune, step: number, energy: number): Hit[] {
  const [name, band] = tune.form[Math.floor(step / SECTION) % tune.form.length];
  const part = tune.sections[name];
  const i = step % SECTION;
  const bar = i >> 3;
  const beat = i & 7;
  const chord = part.chords[bar * 2 + (beat >> 2)];
  const changes = beat >= 4 && part.chords[bar * 2].root !== chord.root;
  const following = part.chords[(bar * 2 + 2) % 16];
  const full = energy === 1;
  const hits: Hit[] = [];
  const late = beat % 2 ? tune.swing : 0;
  const hit = (voice: Voice, midi: number, len: number, vel: number, notes?: number[]) => hits.push({ voice, midi, at: late, len, vel, notes });
  const drum = (voice: Voice, vel: number, midi = 60) => hit(voice, midi, 1, vel);
  const strum = (voice: Voice, vel: number) => {
    const notes = voicing(chord);
    hit(voice, notes[0], voice === "chick" ? 1 : 2, vel, notes);
  };
  const root = above(chord.root, 40);
  const fifth = above(chord.tones[2], root - 7);
  const goal = above(following.root, 40);
  const fits = (midi: number) =>
    (tune.key.includes(midi % 12) || chord.tones.includes(midi % 12)) && !chord.tones.some((tone) => [1, 11].includes((tone - midi + 120) % 12));
  // The bass steps into the next chord from beside it, on a note that belongs.
  const approach = [goal - 1, goal - 2, goal + 2].find(fits) ?? fifth;
  const bass = (midi: number, len: number, vel: number) => hit("bass", midi, len, full ? vel : vel * 0.8);
  const lastBar = bar === 7;
  switch (tune.groove) {
    case "barn":
      if (beat === 0) bass(root, 2, 1);
      if (beat === 4) bass(changes ? root : fifth, 2, 0.9);
      if (beat === 6 && bar % 2 && following.root !== chord.root) bass(approach, 2, 0.75);
      if (beat % 4 === 2) strum(full ? "chick" : "strum", full ? 0.8 : 0.5);
      if (full) {
        if (beat % 4 === 0) drum("kick", beat ? 0.8 : 1);
        if (beat % 4 === 2 && !(lastBar && beat === 6)) drum("snare", 0.6);
        drum("shaker", beat % 2 ? 0.55 : 0.3);
        if (lastBar && beat >= 5) drum("snare", 0.35 + (beat - 5) * 0.15);
      }
      break;
    case "stroll":
      if (full ? beat % 2 === 0 : beat % 4 === 0) {
        const third = above(chord.tones[1], root);
        const walk =
          part.chords[bar * 2].root === part.chords[bar * 2 + 1].root
            ? [root, third, above(chord.tones[2], root), following.root === chord.root ? third : approach]
            : [root, third, root, approach];
        bass(full ? walk[beat / 2] : beat ? fifth : root, 2, beat % 4 ? 0.8 : 1);
      }
      if (full ? beat === 3 || beat === 6 : beat === 2 || beat === 6) strum("strum", full ? 0.5 : 0.45);
      if (full) {
        if (beat === 0 || beat === 5) drum("kick", beat ? 0.4 : 0.75);
        if (beat % 4 === 2) drum("brush", 0.8);
        drum("hat", beat % 2 ? 0.5 : 0.25);
        if (lastBar && beat >= 6) drum("block", 0.4, beat === 6 ? 60 : 55);
      }
      break;
    case "tiptoe":
      if (beat % 4 === 0) bass(beat ? fifth : root, 1, beat ? 0.8 : 1);
      if (beat === 7 && bar % 2 && following.root !== chord.root) bass(approach, 1, 0.6);
      if (beat % 4 === 2) strum("chick", full ? 0.65 : 0.4);
      if (full) {
        if (beat === 0 || beat === 4) drum("kick", beat ? 0.45 : 0.75);
        if (beat === 2 || beat === 6) drum("brush", 0.5);
        if (beat === 3 || beat === 7) drum("hat", 0.55);
        if ((beat === 5 && bar % 2 === 0) || (beat === 1 && bar % 2)) drum("block", 0.45, bar % 4 < 2 ? 60 : 64);
        if (lastBar && beat >= 5) drum("block", 0.5, 67 - (beat - 5) * 4);
      }
      break;
    case "gallop":
      if (full) bass(beat === 3 || beat === 6 ? root + 12 : beat === 7 && following.root !== chord.root ? approach : root, 1, beat % 4 === 0 ? 0.95 : 0.65);
      else if (beat % 2 === 0) bass(beat === 6 ? fifth : root, 1, beat % 4 ? 0.75 : 1);
      if (beat % 4 === 2 || (full && beat === 7 && following.root === chord.root)) strum("chick", beat === 7 ? 0.45 : 0.7);
      if (full) {
        if (beat === 0 || beat === 3 || beat === 4) drum("kick", beat === 3 ? 0.6 : 1);
        if (beat % 4 === 2) drum("snare", 0.8);
        drum("hat", beat % 2 ? 0.35 : 0.55);
        if (lastBar && beat >= 4) drum("kick", 0.6, 74 - (beat - 4) * 3);
      } else if (beat === 0 || beat === 4) drum("kick", beat ? 0.3 : 0.5);
      break;
    case "porch": {
      if (beat === 0) bass(root, 4, 1);
      if (beat === 4) bass(changes ? root : fifth, 4, 0.8);
      const [low, mid, high] = voicing(chord);
      if (beat % 2 || beat === 2 || beat === 6) hit("guitar", [low, low, mid, high, low, low, high, mid][beat], 2, 0.32);
      if (beat % 4 === 2) drum("brush", full ? 0.7 : 0.3);
      if (full) {
        if (beat === 0) drum("kick", 0.6);
        drum("shaker", beat % 2 ? 0.4 : 0.2);
        if (beat % 4 === 2) strum("strum", 0.35);
      }
      break;
    }
  }
  const [first, second] = full ? tune.bands[band] : tune.calm;
  const accent = beat % 4 === 0 ? 1 : beat % 2 ? 0.82 : 0.9;
  // The tune, and in the second time through it a harmony underneath.
  const note = part.lead[i];
  if (note) {
    hit(first, note.midi, note.len, accent);
    if (full && name === "A2" && note.len > 1) hit(second, harmony(note.midi, chord), note.len, 0.45);
  }
  const answer = part.reply[i];
  if (answer) hit(second, answer.midi, answer.len, accent * 0.85);
  if (
    full &&
    tune.groove !== "tiptoe" &&
    tune.groove !== "porch" &&
    (name === "B" || name === "C") &&
    first !== "banjo" &&
    second !== "banjo" &&
    !(tune.groove === "stroll" && beat % 2 === 0)
  ) {
    // A banjo rolls along under the middle sections, if it is not busy.
    const roll = chord.tones
      .slice(0, 3)
      .map((tone) => above(tone, 62))
      .sort((a, b) => a - b);
    hit("banjo", roll[[0, 1, 2, 0, 1, 2, 0, 2][beat]], 1, 0.28);
  }
  // And a chicken, at the ends of phrases.
  if (full && ((bar === 3 && (beat === 6 || beat === 7)) || (lastBar && beat === 7))) drum("bok", beat === 7 ? 0.8 : 0.55, 60 + (beat === 7 ? 3 : 0));
  return hits;
}

/** A few taps on the snare, for the bar before the full band comes in. */
export const pickup = (step: number): Hit[] => (step % 8 < 5 ? [] : [{ voice: "snare", midi: 60, at: 0, len: 1, vel: 0.2 + ((step % 8) - 5) * 0.15 }]);
