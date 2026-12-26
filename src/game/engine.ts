import type { Coming, Game } from "./types";
import { harvest } from "./beds";
import { SCRATCHES } from "./flock";
import { spawn } from "./fresh";
import { goldPay } from "./golden";
import { isPromoted } from "./hands";
import { warmEggs } from "./hatch";
import { halved, medalsFor } from "./honours";
import { marketAfter, openMarket } from "./market";
import { lastRound, ownRound, payIn } from "./legs";
import { moveRaiders } from "./march";
import { MAX_EGGS, bringLitter, eggsOut } from "./mischief";
import { sendCart } from "./cart";
import { bringsChick, seeHome, sendChick } from "./chick";
import { isTrying } from "./dared";
import { beginDare, endDare, offerDare, rushed, tickDare } from "./dares";
import { BRAVE, earlyCorn, isAbout, latestRound, shareLeft, whyNotEarly } from "./overlap";
import { tickDog } from "./dog";
import { relight } from "./moth";
import { perkPay } from "./perks";
import { comingIn, isSpoilt, puzzleOf } from "./puzzles";
import { rollPumpkins } from "./pumpkins";
import { together } from "./purse";
import { putBack } from "./raccoon";
import { clearNests } from "./cuckoo";
import { freshHay } from "./goat";
import { RAIDERS } from "./raiders";
import { tickKings } from "./ratking";
import { restat } from "./restat";
import { runStorm } from "./lightning";
import { isRaining, rainsIn } from "./river";
import { HZ, queueFor } from "./rounds";
import { getUsedToHim } from "./scarecrow";
import { setPieceOf } from "./setpieces";
import { dress } from "./showground";
import { moveShots } from "./shots";
import { everyBird, isWinged } from "./state";
import { runTrain } from "./train";
import { dressUp, seeThrough } from "./disguise";
import { tickAbilities } from "./tricks";
import { greet } from "./trophies";
import { runBirds } from "./turns";

// A game, moved on by one tick at a time, and the rounds it is made of. A game is plain data, so it can be saved as it
// stands. Nothing in this folder draws or makes a sound: what happens goes in `events`, for the screen to pick up.
//
// Every file here only asks things of the ones below it, never the other way about. From the bottom: the tables (flock,
// raiders, yards, plans, rounds, legs), what is asked about a game (state, ground, frost, river, perks), what is done to a
// raider (blows, aim, shots, sorties, abilities), `restat`, whose turn it is (march, turns, tricks), and this. What the
// player does is in birds, braziers, moving (the scarecrow) and market.

/** Starts the next round, when the last one is over. `line` is who comes in it, if that is not for the yard to say (see fox.ts). */
export function sendRound(g: Game, line?: Coming[]): boolean {
  if (g.phase !== "build") return false;
  together(g, () => callRound(g, g.round + 1, undefined, line));
  if (isTrying(g, "both")) sendEarly(g);
  return true;
}

/** Sends the next round on top of the ones still out, for extra corn. */
export function sendEarly(g: Game): boolean {
  if (whyNotEarly(g)) return false;
  const last = latestRound(g);
  const bonus = earlyCorn(g);
  if (shareLeft(g, last) >= BRAVE) g.hurried++;
  together(g, () => {
    g.corn += bonus;
    callRound(g, last + 1, bonus);
  });
  return true;
}

function callRound(g: Game, round: number, early?: number, line?: Coming[]) {
  const quiet = g.phase === "build";
  const dry = !isRaining(g);
  g.phase = "wave";
  g.sent = round;
  if (quiet) beginDare(g);
  const own = ownRound(g, round);
  const puzzle = puzzleOf(g);
  const who = line ?? (puzzle ? comingIn(puzzle, round, g.tick) : queueFor(g.map, own, g.tick));
  const fresh = rushed(
    g,
    dressUp(g, round, who).map((c) => ({ ...c, round })),
  );
  g.queue = quiet ? fresh : [...g.queue, ...fresh].sort((a, b) => a.at - b.at);
  // One under a raccoon's arm misses nothing by it, if she is got back.
  for (const b of everyBird(g)) {
    // Nor does he get another life.
    if (quiet || b.kind !== "tom") b.used = 0;
    if (b.kind === "goldie") {
      // Four scratches for each round, however close together they come: what she has not got to yet is not lost.
      if (quiet || b.left <= 0) b.cd = 2 * HZ;
      b.left = (quiet ? 0 : b.left) + SCRATCHES;
      if (b.s.early && g.towers.includes(b)) {
        g.corn += b.s.early;
        g.events.push({ t: "corn", x: b.x, y: b.y, n: b.s.early });
      }
    }
    // Tom only gets his breath back in the quiet, or calling a round would be a way to heal him in the thick of it.
    if (b.s.mend && quiet) b.hp = b.s.hp;
  }
  const piece = setPieceOf(g.map, own);
  if (piece === "cart") sendCart(g, round);
  // How far everybody sees may have changed with the weather.
  else if (piece) restat(g);
  if (bringsChick(g, round)) sendChick(g, round);
  g.events.push({ t: "round", n: round, boss: fresh.some((r) => RAIDERS[r.kind].boss), ...(early === undefined ? {} : { early }) });
  if (dry && rainsIn(g.map, own)) g.events.push({ t: "rain" });
}

/** Carries on past the last round. */
export function playOn(g: Game) {
  if (g.phase === "won" && !g.season) {
    g.onward = true;
    g.phase = "build";
    openMarket(g);
  }
}

/** Works out who is in the light of a lantern this tick. */
function lightUp(g: Game) {
  for (const r of g.raiders) r.lit = false;
  for (const b of g.towers) {
    if (b.kind !== "dot" || b.stunUntil > g.tick || b.dimUntil) continue;
    for (const r of g.raiders) {
      // A flare reaches everywhere, and dazzles what flies.
      if (b.power > 0 && isWinged(r)) r.shownUntil = Math.max(r.shownUntil, g.tick + 1);
      if (b.power > 0 || Math.hypot(r.x - b.x, r.y - b.y) <= b.s.range) r.lit = true;
    }
  }
}

/** Takes away the raiders who are done for, and lets go whatever they had with them. */
function clearAway(g: Game) {
  const done = g.raiders.filter((r) => r.hp <= 0);
  if (!done.length) return;
  g.raiders = g.raiders.filter((r) => r.hp > 0);
  for (const r of done) bringLitter(g, r);
  if (done.filter((r) => putBack(g, r)).length) restat(g);
}

/** Moves the game on by one tick. */
export function step(g: Game) {
  if (g.phase !== "lost" && g.phase !== "won") together(g, () => goOn(g));
}

function goOn(g: Game) {
  g.tick++;
  while (g.queue.length && g.queue[0].at <= g.tick) greet(g, spawn(g, g.queue.shift()!));
  if (g.phase === "wave") tickAbilities(g);
  // Lanterns first, so that everybody sees the same moles this tick.
  relight(g);
  lightUp(g);
  seeThrough(g);
  tickKings(g);
  runTrain(g);
  runStorm(g);
  tickDog(g);
  moveRaiders(g);
  runBirds(g);
  moveShots(g);
  rollPumpkins(g);
  clearAway(g);
  if (isPromoted(g.towers)) restat(g);
  // The last egg is not lost while the thief who has it can still be caught.
  if ((g.eggs <= 0 && !eggsOut(g)) || isSpoilt(g)) {
    g.phase = "lost";
    g.events.push({ t: "lost" });
    return;
  }
  tickDare(g);
  if (g.phase === "wave") settle(g);
}

/** Counts the rounds that are over. One is held once none of its raiders are left, nor any from the rounds before it, so
    a round that is cleared ahead of an older one waits its turn, and each is paid for once. */
function settle(g: Game) {
  const last = latestRound(g);
  const clear = !g.queue.length && !g.raiders.length;
  const from = g.round;
  // Anybody at all holds up the last round out, whichever they came with.
  while (g.round < last && (clear || (g.round + 1 < last && !isAbout(g, g.round + 1)))) {
    g.round++;
    const bonus = halved(g, payIn(g, g.round));
    g.corn += bonus;
    for (const b of g.towers) {
      if (!b.s.lay || g.eggs >= MAX_EGGS) continue;
      g.eggs = Math.min(MAX_EGGS, g.eggs + b.s.lay);
      g.events.push({ t: "lay", x: b.x, y: b.y });
    }
    perkPay(g);
    goldPay(g);
    warmEggs(g);
    getUsedToHim(g);
    if (marketAfter(g, g.round)) g.owed++;
    g.events.push({ t: "held", n: g.round, bonus });
    endDare(g);
  }
  if (g.round > from) harvest(g, from + 1);
  if (clear) {
    g.shots.length = 0;
    g.fallen.length = 0;
    freshHay(g);
    clearNests(g);
    if (g.round === lastRound(g) && !g.onward) {
      g.phase = "won";
      seeHome(g);
      g.medals = medalsFor(g);
      g.events.push({ t: "won" });
    } else {
      g.phase = "build";
      dress(g);
      openMarket(g);
      offerDare(g);
    }
  }
  // The fog lifts with the round it came with.
  for (let round = from + 1; round <= g.round; round++)
    if (setPieceOf(g.map, ownRound(g, round))) {
      restat(g);
      break;
    }
}
