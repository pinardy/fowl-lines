import { arrange, lengthOf, pickup } from "./arrange";
import { Deck } from "./instruments";
import { audio } from "./sounds";
import { SECTION, TUNES, type Tune, type TuneName } from "./tunes";

// Plays the music: works a little way ahead of the clock, changes tune with a short fade, and
// remembers where each one had got to. It is quiet between rounds, and the band comes in when one starts.

const VOLUME = 0.3;
/** Seconds between looks at the clock, and how far ahead of it to play. */
const EVERY = 0.08;
const AHEAD = 0.4;
const tunes: Record<TuneName, Tune> = TUNES;

let wanted: TuneName | null = null;
let energy = 0;
let on = true;
let held = false;
let level = 1;
let timer = 0;
let playing: { name: TuneName; deck: Deck; step: number; next: number; energy: number } | null = null;
let master: GainNode | null = null;
let listening = false;

/** Where each tune left off. */
const places: Partial<Record<TuneName, number>> = {};
/** Seconds in an eighth. */
const eighth = (name: TuneName): number => 30 / tunes[name].bpm;

/** Fades out what is playing, and marks its place, back to the start of a stretch of `round` eighths. */
function stop(fade: number, round: number) {
  if (!playing) return;
  const { name, deck, step, next } = playing;
  const heard = Math.max(0, step - Math.ceil(Math.max(0, next - deck.out.context.currentTime) / eighth(name)));
  places[name] = Math.floor(heard / round) * round;
  deck.retire(fade);
  playing = null;
}

function pump() {
  const c = audio();
  if (!c || !wanted) return;
  if (master?.context !== c) {
    master = c.createGain();
    master.gain.value = VOLUME * level;
    master.connect(c.destination);
    playing = null;
  }
  const now = c.currentTime;
  const changing = playing !== null && playing.name !== wanted;
  if (changing) stop(0.35, SECTION);
  playing ??= { name: wanted, deck: new Deck(c, master, tunes[wanted]), step: places[wanted] ?? 0, next: now + (changing ? 0.3 : 0.06), energy };
  const p = playing;
  const tune = tunes[p.name];
  const len = eighth(p.name);
  if (p.next < now + 0.01) {
    // Left behind, as a page in the background is: skip on rather than hurry to catch up.
    const missed = Math.ceil((now + 0.01 - p.next) / len);
    p.step += missed;
    p.next += missed * len;
  }
  while (p.next < now + AHEAD) {
    const step = p.step % lengthOf(tune);
    // The band comes in on a bar, and goes quiet every other one.
    if (step % 8 === 0 && (energy > p.energy || step % 16 === 0)) p.energy = energy;
    for (const hit of arrange(tune, step, p.energy)) p.deck.play(hit, p.next, len, p.energy);
    if (energy > p.energy) for (const hit of pickup(step)) p.deck.play(hit, p.next, len, 1);
    p.step = step + 1;
    p.next += len;
  }
  p.deck.warm();
}

/** Runs the clock only while there is something to hear. */
function refresh() {
  if (wanted && on && !held && !document.hidden) {
    if (!timer) timer = window.setInterval(pump, EVERY * 1000);
    return;
  }
  window.clearInterval(timer);
  timer = 0;
  stop(0.12, 8);
}

/** Starts a tune by name. Safe to call before audio is unlocked; it begins once it can. */
export function startMusic(name: TuneName) {
  if (!listening) document.addEventListener("visibilitychange", refresh);
  listening = true;
  if (name === "menu" && wanted !== name) energy = 0;
  wanted = name;
  refresh();
}

/** 0 for the quiet pair, 1 for the full band. */
export function setEnergy(value: number) {
  energy = value;
}

/** Silences the music while the game is paused. */
export function holdMusic(hold: boolean) {
  held = hold;
  refresh();
}

export function setMusicOn(value: boolean) {
  on = value;
  refresh();
}
