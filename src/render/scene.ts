import type { Bird, Breed, FlockId, Game, Raider, RaiderId, Shot, ShotKind, Spot } from "../game/types";
import { isBuilding } from "../game/beaver";
import { isBelow } from "../game/burrows";
import { isBroody } from "../game/cuckoo";
import { hayLeft, onHay } from "../game/hay";
import { WARNS } from "../game/bosses";
import { isAsleep } from "../game/dared";
import { FLOCK, SHELLY_DIG } from "../game/flock";
import { BRAZIER, isBuried, isWinter } from "../game/frost";
import { isDim, liftOf, lightOf, onBale } from "../game/ground";
import { reekOn } from "../game/mischief";
import { isOn } from "../game/overlap";
import { isStaring } from "../game/peacock";
import { honeyFlies } from "../game/perks";
import { RAIDERS } from "../game/raiders";
import { statsAt } from "../game/restat";
import { HZ } from "../game/rounds";
import { NOTICED } from "../game/scarecrow";
import { POST } from "../game/sorties";
import { isDiving } from "../game/sea";
import { birdOf, isFlying, isUnder, raiderOf } from "../game/state";
import { isRiding } from "../game/stoker";
import { isBrewing, isStormy } from "../game/storm";
import { needsSight } from "../game/trees";
import { ringAt } from "../game/wind";
import { hostOf } from "../game/wren";
import { WIDTH, YARDS, pathOf, pointAt } from "../game/yards";
import { BARN, CREAM, LEAF, STRAW } from "../palette";
import { drawFallen, drawMarks, drawNests } from "./aftermath";
import { drawBurrows, drawDip } from "./burrows";
import { PERCHED, drawBroody, drawEggRings, drawPicking } from "./cuckoo";
import { CUCKOO_FLAP } from "./ferret-goat-cuckoo";
import { tendHay } from "./hay";
import { cropThings, drawBedRings } from "./beds";
import { BEAMS_AT, drawBeams, drawOut, raised } from "./barn";
import { drawChickMark, drawLost, drawOnHisBack } from "./chick";
import { drawBoats, drawBubbles, drawSea, flyingIn, hopOf } from "./boats";
import { drawChicken, flashPalette } from "./chicken";
import { SUNK, drawClutch } from "./clutch";
import { SIZE, drawRaider, raiderHeight, type RaiderPose } from "./critters";
import { drawLine, drawSnores } from "./dare";
import { ROOK_FLAP } from "./hedgehog-rook";
import { drawBackDoor, drawFlame, drawFriend, drawHopes, drawWouldBe } from "./friends";
import { dogThings, drawErrand, type DogGhost } from "./herding";
import { drawPaddling, drawRoute, isWet } from "./heron";
import { TALLER, drawInCostume, inCostume } from "./disguise";
import { UNLIT, drawLamps } from "./moth";
import { lampGlow, paintGloom, paintYard, washOf, type Backdrop } from "./field";
import { drawWayOpen, gateThings } from "./gate";
import { drawBaleRing } from "./ground";
import { drawWayThrough, wicketThings } from "./kit";
import { drawFlyway, drawInPen, drawWouldGo, type FencePen } from "./meadow";
import { drawDam, drawNewIce, drawTelling, shaken } from "./marks";
import type { Particles } from "./particles";
import { drawPicked } from "./picked";
import { HEAVE, drawReady, drawRuns, drawWouldRoll, isHector, pumpkinThings } from "./pumpkins";
import { BIRD_SCALE, RAIDER_SCALE, bearing, breathOf, breathing, idlePose, isBlinking, poseOf, raiderPose, rankOf, throwPose, throwTicks } from "./pose";
import { drawRider, drawStop, railwayThings } from "./railway";
import { drawHaze, drawWhiff } from "./reek";
import { drawAfterHim, drawOnBack, drawPerches, inHandSeat } from "./rider";
import { HIM, drawHim, drawStartled, drawStops, type StrawGhost } from "./scarecrow";
import { drawOwner, drawOwnerOnBack } from "./team";
import { drawRain, drawRiver, drawSoaked, drawWading, drawWetWheels } from "./river";
import { drawArrows, drawTrying } from "./steps";
import { drawOutlook, drawTree } from "./trees";
import { awayFrame, drawBrood, drawHome, framePose, whereabouts } from "./sorties";
import { MURK, drawCart, drawGaps, drawMist } from "./setpieces";
import { drawSplashes, drawStorm, drawStormRing, paintStorm, stormGloom, stormMurk } from "./storm";
import { blit, findSprite, makeSprite, setSpriteScale, type Box, type Sprite } from "./sprites";
import { aweSprite, drawAgog, isBusyPercy, isMarked } from "./stare";
import { text } from "./text";
import { vehicleSprite } from "./train";
import { bootSize, drawFlare, drawPower, frightSprite } from "./tricks";
import { drawFlight } from "./kite";
import { drawGoldNest, drawGoldThief } from "./golden";
import { drawLogs, drawToken } from "./trophies";
import { drawGrass, drawGusts, windThings } from "./wind";
import { drawBrazier, drawBuried, drawFlakes, drawHearthRing, drawMelt, firesKey, thawedYard, type FireGhost } from "./winter";
import { blank, drawBar, drawMound, drawPad, drawRipple, drawShot, drawStar, oval } from "./things";

// Draws the yard as it stands. Most of what moves is copied from pictures drawn once (see sprites.ts); the
// poses that are not seen often are drawn there and then.

type Ctx = CanvasRenderingContext2D;

interface View {
  /** Pixels to a unit. */
  k: number;
  /** How much bigger than usual to write, on a small screen. */
  words: number;
  tick: number;
  /** The bird, brazier or raider whose panel is open, or 0. */
  selected: number;
  particles: Particles;
  backdrop: Backdrop;
  /** The bird about to be put down. */
  ghost: { kind: FlockId; spot: Spot; show: boolean } | null;
  /** The bird the one in hand is, if she is being moved and not bought. */
  moving?: Bird;
  /** The same for a brazier. */
  fire?: FireGhost | null;
  /** And for the scarecrow. */
  straw?: StrawGhost | null;
  /** The sheepdog, about to be sent somewhere. */
  dog?: DogGhost | null;
  /** And for fences, in an open field. */
  pen?: FencePen | null;
  /** Whether to mark whoever could have a next step. */
  marks: boolean;
  /** Like `tick`, but it goes on while the yard is stopped. */
  now: number;
  /** Which of the picked bird's two paths is being thought about, if either. */
  trying: number | null;
}

/** The ring that shows how far a bird reaches: cream, or red where she cannot go. Among trees, `map` is given for one who
    has to see what she throws at, and the ring is dark where she cannot. */
function drawReach(ctx: Ctx, x: number, y: number, r: number, ok: boolean, tick: number, map?: number) {
  ctx.save();
  if (map !== undefined && ok) drawOutlook(ctx, map, { x, y }, r);
  ctx.fillStyle = !ok ? "rgba(181,57,44,0.2)" : map === undefined ? "rgba(255,246,227,0.16)" : "transparent";
  ctx.strokeStyle = ok ? "rgba(255,246,227,0.85)" : "rgba(181,57,44,0.9)";
  ctx.lineWidth = 2;
  ctx.setLineDash([9, 7]);
  ctx.lineDashOffset = -tick * 0.25;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** How far a bird would reach from a spot, with the dark, the hay and her neighbours counted in, and what to say about it. */
function reachOf(g: Game, kind: FlockId, spot: Spot, moving?: Bird): { reach: number; note: string } {
  const { s, dark } = statsAt(moving ? { ...g, towers: g.towers.filter((b) => b !== moving) } : g, kind, spot, moving?.up);
  if (isBuried(g, { kind, ...spot })) return { reach: s.splash, note: "Under snow she won't go off" };
  const hay = s.range > 0 && onHay(g, { kind, x: spot.x, y: spot.y });
  const murk = isOn(g, "fog") ? "fog" : "dark";
  return { reach: s.range || s.splash || 0, note: hay ? (dark ? `On hay, but in the ${murk}` : "On hay: reaches further") : dark ? `In the ${murk}: shorter reach` : "" };
}

// Pictures are kept under a number. The top part of it says what sort of thing it is, and the rest which one,
// and which frame.
const BIRD = 0;
const RAIDER = 1 << 20;
const SHADOW = 2 << 20;
const MOUND = 3 << 20;
const SHOT = 4 << 20;
const BAR = 5 << 20;
const BIRD_IDS = Object.keys(FLOCK) as FlockId[];
const RAIDER_IDS = Object.keys(RAIDERS) as RaiderId[];
const SHOT_KINDS: ShotKind[] = ["egg", "honey", "quill", "boot", "stone", "clod"];

const TURN = Math.PI * 2;
/** The nearest of `frames` frames round a full turn. */
const frameAt = (angle: number, frames: number): number => ((Math.round((angle / TURN) * frames) % frames) + frames) % frames;

/** How far each breed reaches from between its feet, and the extra for a head thrown forward and for a lantern. */
const BIRD_BOX: Record<Breed, Box> = {
  rooster: { left: 68, right: 34, up: 113, down: 12 },
  hen: { left: 44, right: 34, up: 100, down: 12 },
  chick: { left: 33, right: 33, up: 67, down: 12 },
  goose: { left: 60, right: 58, up: 108, down: 12 },
  owl: { left: 40, right: 40, up: 92, down: 14 },
  turkey: { left: 76, right: 54, up: 112, down: 12 },
  wren: { left: 32, right: 32, up: 48, down: 8 },
  peacock: { left: 102, right: 38, up: 112, down: 12 },
};
/** The goose with her neck out or her wings up, and the owl with her wings spread. */
const AWAY_BOX: Partial<Record<Breed, Box>> = {
  goose: { left: 72, right: 82, up: 108, down: 14 },
  owl: { left: 82, right: 82, up: 112, down: 26 },
};
const LUNGE = 19;
const LANTERN = 12;
/** Frames in a throw, and of breathing during one. */
const THROWS = 8;
const THROW_BREATHS = 2;

/** Copies a picture to a place in units, on whole pixels. */
function stamp(ctx: Ctx, s: Sprite, x: number, y: number, k: number, flip: boolean = false) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  blit(ctx, s, Math.round(x * k), Math.round(y * k), flip);
  ctx.setTransform(k, 0, 0, k, 0, 0);
}

/** The kept picture of a bird, or null if she is doing something that has none. */
function birdSprite(g: Game, b: Bird, view: View): Sprite | null {
  if (g.phase === "won" || g.phase === "lost" || b.stunUntil > g.tick || b.dimUntil || isAsleep(g, b) || isBroody(g, b) || isBlinking(view.tick, b.id)) return null;
  const { kind } = b;
  let frame = 0;
  if (kind === "pepper" || kind === "shelly") return null;
  if (kind === "goldie") {
    if (b.act < 34 || (g.phase === "wave" && b.left > 0 && b.cd < 50)) return null;
  } else if (kind === "rusty") {
    if (b.act < 46) return null;
  } else if (kind === "turkey") {
    if (b.act < HEAVE) return null;
  } else if (kind === "peacock") {
    if (isBusyPercy(b, view.tick)) return null;
  } else if (kind === "tom") {
    if (b.act < 8) return null;
  } else if (FLOCK[kind].goes) {
    const away = awayFrame(b);
    if (away.frame) return awaySprite(b, away.frame, away.pace);
  } else {
    const long = throwTicks(b);
    if (b.act < long) frame = Math.max(1, Math.round((1 - b.act / long) * THROWS));
  }
  const breaths = frame ? THROW_BREATHS : Math.max(8, Math.min(20, Math.round(view.k * 8)));
  const breath = Math.round(((breathOf(view.tick, b.id) + 1) / 2) * breaths);
  const rank = rankOf(b);
  const key = BIRD + (((BIRD_IDS.indexOf(kind) * 5 + rank) * 16 + frame) * 32 + breath);
  const had = findSprite(key);
  if (had) return had;
  const def = FLOCK[kind];
  const z = BIRD_SCALE * def.size;
  const box = BIRD_BOX[def.breed];
  const room = { left: box.left * z, right: (box.right + (frame ? LUNGE : 0) + (def.look.lantern ? LANTERN : 0)) * z, up: box.up * z, down: box.down * z };
  return makeSprite(key, room, (ctx) => {
    if (def.ground !== "water" && kind !== "owl") birdShadow(ctx, def.size, 0, 0);
    ctx.scale(z, z);
    const pose = breathing((breath / breaths) * 2 - 1);
    drawChicken(ctx, def, frame ? throwPose(kind, pose, frame / THROWS) : bearing(kind, pose), undefined, rank);
  });
}

/** The kept picture of a goose or an owl who is out. Which step of a run it is goes where the breathing goes for the others. */
function awaySprite(b: Bird, frame: number, pace: number): Sprite {
  const rank = rankOf(b);
  const key = BIRD + (((BIRD_IDS.indexOf(b.kind) * 5 + rank) * 16 + frame) * 32 + pace);
  const had = findSprite(key);
  if (had) return had;
  const def = FLOCK[b.kind];
  const z = BIRD_SCALE * def.size;
  const box = AWAY_BOX[def.breed]!;
  return makeSprite(key, { left: box.left * z, right: box.right * z, up: box.up * z, down: box.down * z }, (ctx) => {
    if (b.kind === "goose") birdShadow(ctx, def.size, 0, 0);
    ctx.scale(z, z);
    drawChicken(ctx, def, framePose(b, breathing(0), frame, pace), undefined, rank);
  });
}

const birdShadow = (ctx: Ctx, size: number, x: number, y: number) => oval(ctx, x, y + 1, 19 * size, 6 * size, "rgba(20,8,2,0.22)");

function drawBird(ctx: Ctx, g: Game, b: Bird, view: View) {
  const def = FLOCK[b.kind];
  if (def.goes) {
    drawGoer(ctx, g, b, view);
    return;
  }
  const wet = def.ground === "water";
  const lift = liftOf(g.map, b);
  const y = wet ? b.y + 4 : b.y - lift + (b.sits ? SUNK : isBroody(g, b) ? -PERCHED : 0);
  drawPower(ctx, { ...b, y: b.y - lift }, view.tick);
  if (wet) drawPad(ctx, b.x, y + 2);
  if (b.sits) drawClutch(ctx, b, b.x, b.y - lift, view.tick, "back");
  const sprite = birdSprite(g, b, view);
  if (isHector(b.kind)) drawReady(ctx, g, b);
  if (sprite) stamp(ctx, sprite, b.x, y, view.k, b.face < 0);
  else {
    const px = Math.round(b.x * view.k) / view.k;
    const py = Math.round(y * view.k) / view.k;
    if (!wet) birdShadow(ctx, def.size, px, py);
    ctx.save();
    ctx.translate(px, py);
    const z = BIRD_SCALE * def.size;
    ctx.scale(b.face * z, z);
    const shelly = b.kind === "shelly";
    if (shelly) ctx.translate(0, 5);
    const bitten = b.kind === "tom" && b.act < 4;
    drawChicken(ctx, b.dimUntil ? UNLIT : def, poseOf(b, view.tick, g), bitten ? flashPalette(def) : undefined, rankOf(b));
    if (shelly && isBuried(g, b)) drawBuried(ctx, 0, -4);
    else if (shelly) drawMound(ctx, 0, -4, b.age >= SHELLY_DIG * HZ, view.tick);
    ctx.restore();
  }
  if (b.sits) drawClutch(ctx, b, b.x, b.y - lift, view.tick, "front");
  drawBroody(ctx, g, b, b.x, b.y - lift, view.tick);
  drawSnores(ctx, g, b, b.y - lift, view.tick);
  if (b.stunUntil > g.tick) drawDizzy(ctx, b.x, b.y - lift - 58 * def.size, view.tick);
  if (reekOn(g, b)) drawWhiff(ctx, { ...b, y: b.y - lift }, view.tick);
  if (b.kind === "tom" && b.hp < b.s.hp) drawBar(ctx, b.x, b.y - 78, 40, b.hp / b.s.hp, LEAF);
  if (b.id === view.selected) {
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y - lift + 1, 24 * def.size, 9 * def.size, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Stars round her head. */
function drawDizzy(ctx: Ctx, x: number, y: number, tick: number) {
  for (let i = 0; i < 3; i++) {
    const a = tick * 0.12 + (i * Math.PI * 2) / 3;
    drawStar(ctx, x + Math.cos(a) * 15, y + Math.sin(a) * 5, 4.5, STRAW);
  }
}

/** Mabel or Olive, wherever she has got to. Her nest or post is drawn by itself, as it does not go with her. */
function drawGoer(ctx: Ctx, g: Game, b: Bird, view: View) {
  const { size } = FLOCK[b.kind];
  const owl = b.kind === "owl";
  const at = whereabouts(g, b);
  if (owl && b.out) oval(ctx, at.x, at.ground + 2, 15, 5, "rgba(20,8,2,0.22)");
  if (b.id === view.selected) {
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(at.x, at.ground + 1, 28 * size, 10 * size, 0, 0, TURN);
    ctx.stroke();
  }
  drawPower(ctx, { ...b, x: at.x, y: at.ground }, view.tick);
  const home = liftOf(g.map, b);
  drawBrood(ctx, b, view.tick, { x: b.x, y: b.y - home }, true);
  const sprite = birdSprite(g, b, view);
  if (sprite) stamp(ctx, sprite, at.x, at.y, view.k, b.face < 0);
  else {
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.scale(b.face * BIRD_SCALE * size, BIRD_SCALE * size);
    drawChicken(ctx, FLOCK[b.kind], poseOf(b, view.tick, g), undefined, rankOf(b));
    ctx.restore();
  }
  if (!b.out) drawHome(ctx, b, b.x, b.y - home, view.k, "front");
  drawBroody(ctx, g, b, b.x, b.y - home, view.tick);
  drawBrood(ctx, b, view.tick, { x: b.x, y: b.y - home }, false);
  if (b.stunUntil > g.tick) drawDizzy(ctx, at.x, at.y - 62 * size, view.tick);
  if (reekOn(g, b)) drawWhiff(ctx, { ...b, x: at.x, y: at.y }, view.tick);
}

/** A mole on its way: a line of thrown-up earth, and a mound that heaves. */
function drawUnder(ctx: Ctx, g: Game, r: Raider, tick: number, k: number) {
  const path = pathOf(g.map, r.lane);
  ctx.fillStyle = "#7a5233";
  ctx.beginPath();
  for (let i = 4; i >= 1; i--) {
    const at = pointAt(path, Math.max(0, r.d - 6 - i * 10));
    ctx.moveTo(at.x + 6 - i * 0.7, at.y);
    ctx.ellipse(at.x, at.y, 6 - i * 0.7, 3.4 - i * 0.4, 0, 0, TURN);
  }
  ctx.fill();
  const heave = Math.round((Math.sin((tick + r.id * 7) * 0.3) + 1) * HEAVES);
  const sprite = findSprite(MOUND + heave) ?? makeSprite(MOUND + heave, { left: 18, right: 18, up: 12, down: 4 }, (c) => mound(c, (heave / HEAVES - 1) * 1.3));
  stamp(ctx, sprite, r.x, r.y, k);
}

const HEAVES = 6;
function mound(ctx: Ctx, heave: number) {
  ctx.fillStyle = "#7a5233";
  ctx.beginPath();
  ctx.ellipse(0, 2, 17, 9.5 + heave, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#96703f";
  ctx.beginPath();
  ctx.ellipse(-2, 1, 10, 6 + heave, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  oval(ctx, 8, 0, 2.8, 1.8, "#5a3b22");
  oval(ctx, -11, 1, 3.2, 1.8, "#5a3b22");
  oval(ctx, 13 + heave, -5 - heave, 1.6, 1.6, "#96703f");
}

/** Frames in a walk, and in the hawk's slow glide. */
const STRIDES = 32;
const GLIDES = 48;
/** How far each raider reaches from its middle, before it is scaled. The bosses are drawn afresh each time. */
const RAIDER_BOX: Partial<Record<RaiderId, Box>> = {
  fox: { left: 28, right: 23, up: 26, down: 2 },
  bucket: { left: 28, right: 23, up: 32, down: 2 },
  weasel: { left: 30, right: 23, up: 18, down: 2 },
  hawk: { left: 32, right: 20, up: 53, down: -11 },
  badger: { left: 19, right: 23, up: 20, down: 3 },
  wolf: { left: 27, right: 28, up: 32, down: 2 },
  magpie: { left: 29, right: 18, up: 44, down: -11 },
  mole: { left: 18, right: 23, up: 17, down: 5 },
  // With room in front for the egg.
  stoat: { left: 32, right: 30, up: 26, down: 3 },
  skunk: { left: 28, right: 24, up: 37, down: 3 },
  sow: { left: 27, right: 28, up: 27, down: 4 },
  piglet: { left: 18, right: 19, up: 22, down: 3 },
  // On his hind legs with a chicken he is taller, and she kicks.
  raccoon: { left: 33, right: 25, up: 41, down: 3 },
  ratking: { left: 26, right: 23, up: 47, down: 3 },
  hedgehog: { left: 22, right: 24, up: 28, down: 3 },
  // With room for a cob.
  rook: { left: 29, right: 29, up: 53, down: -4 },
  ferret: { left: 30, right: 25, up: 22, down: 3 },
  goat: { left: 21, right: 26, up: 36, down: 3 },
  // And for the egg in her feet.
  cuckoo: { left: 31, right: 23, up: 55, down: -8 },
};

/** The flyers who beat their wings all the way, and how fast. */
const FLAPS: Partial<Record<RaiderId, number>> = { magpie: 0.5, rook: ROOK_FLAP, cuckoo: CUCKOO_FLAP };

/** The kept picture of a raider, or null if it is doing something that has none. `shift` is half a pixel or nothing. */
function raiderSprite(r: Raider, pose: RaiderPose, shift: number): Sprite | null {
  const { kind } = r;
  const box = RAIDER_BOX[kind];
  if (!box || pose.bite >= 0 || ((kind === "hawk" || kind === "rook" || kind === "cuckoo") && !pose.flying) || (kind === "cuckoo" && pose.windup) || (kind === "goat" && pose.sits) || (kind === "ratking" && pose.windup) || pose.over || (pose.curl && pose.curl < 1)) return null;
  const flap = FLAPS[kind];
  const flyer = kind === "hawk" || !!flap;
  const frame = kind === "hawk" ? frameAt(pose.tick * 0.12, GLIDES) : frameAt(flap ? pose.tick * flap : pose.stride, STRIDES);
  const bucket = kind === "bucket" && pose.bucket > 0 ? Math.max(1, Math.round(pose.bucket * 8)) : 0;
  // Which bird a raccoon has, in the same five bits.
  const armful = pose.bird ? BIRD_IDS.indexOf(pose.bird) + 1 : 0;
  const key = RAIDER + ((((RAIDER_IDS.indexOf(kind) * 64 + frame) * 32 + (pose.loot || pose.curl ? 1 : bucket || armful)) * 2 + (pose.flash ? 1 : 0)) * 2 + (shift ? 1 : 0));
  const had = findSprite(key);
  if (had) return had;
  const z = SIZE[kind].z * RAIDER_SCALE;
  const room = { left: box.left * z, right: box.right * z, up: box.up * z, down: box.down * z };
  return makeSprite(
    key,
    room,
    (ctx) => {
      ctx.scale(RAIDER_SCALE, RAIDER_SCALE);
      ctx.translate(SIZE[kind].nose * SIZE[kind].z, 0);
      const phase = (frame / (kind === "hawk" ? GLIDES : STRIDES)) * TURN;
      drawRaider(ctx, kind, { ...pose, away: true, bucket: bucket / 8, bob: 0, stride: flyer ? 0 : phase, tick: phase / (kind === "hawk" ? 0.12 : (flap ?? 0.5)) });
    },
    shift,
  );
}

function raiderShadow(ctx: Ctx, half: number, sticky: boolean, x: number, y: number) {
  oval(ctx, x, y + 1, half * 0.9, 5, "rgba(20,8,2,0.2)");
  if (sticky) {
    oval(ctx, x, y + 1, half * 0.8, 4.5, "rgba(240,184,64,0.8)");
    oval(ctx, x - half * 0.2, y + 2, half * 0.3, 2, "rgba(255,226,140,0.85)");
  }
}

function drawRaiderAt(ctx: Ctx, g: Game, r: Raider, view: View) {
  if (isDiving(r)) return drawBubbles(ctx, g, r, view.tick);
  if (isBelow(r)) return drawDip(ctx, g, r, (as) => {
    const { nose, z } = SIZE.ferret;
    ctx.translate(as.x + as.face * nose * z * RAIDER_SCALE, as.y);
    ctx.scale(RAIDER_SCALE, RAIDER_SCALE);
    drawRaider(ctx, "ferret", { ...raiderPose(g, as, view.tick), under: false });
  });
  if (isUnder(g, r)) {
    drawUnder(ctx, g, r, view.tick, view.k);
    return;
  }
  const def = RAIDERS[r.kind];
  const { z, nose } = SIZE[r.kind];
  const pose = raiderPose(g, r, view.tick);
  const half = nose * z * RAIDER_SCALE;
  const up = raised(g, r) + hopOf(g, r);
  if (up) {
    // Its shadow is on the floor, and there is another on the beam if it is standing on one.
    raiderShadow(ctx, half * 0.8, false, r.x, r.y);
    r = { ...r, y: r.y - up };
  }
  const { k } = view;
  const sticky = r.slowUntil > g.tick && (!pose.flying || honeyFlies(g));
  const shadow = SHADOW + RAIDER_IDS.indexOf(r.kind) * 2 + (sticky ? 1 : 0);
  if (!up || !(pose.flying || r.leap)) stamp(ctx, findSprite(shadow) ?? makeSprite(shadow, { left: half, right: half, up: 5, down: 7 }, (c) => raiderShadow(c, half, sticky, 0, 0)), r.x, r.y, k);
  const flip = r.face < 0;
  const px = flip ? -r.x * k : r.x * k;
  // On a coarse screen a slow walker is placed to the half pixel, or it would go in jerks.
  const snapped = k < 1.6 ? Math.round(px * 2) / 2 : Math.round(px);
  const whole = Math.floor(snapped);
  const sprite = inCostume(g, r) ? null : raiderSprite(r, pose, snapped - whole);
  if (sprite) {
    const bob = FLAPS[r.kind] ? Math.sin(pose.tick * 0.16) * 1.5 * z * RAIDER_SCALE : 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    blit(ctx, sprite, flip ? -whole : whole, Math.round((r.y + bob) * k), flip);
    ctx.setTransform(k, 0, 0, k, 0, 0);
  } else {
    ctx.save();
    const wet = isWet(g, r);
    if (wet) {
      // What is under the water is not drawn.
      ctx.beginPath();
      ctx.rect(r.x - half * 2, r.y - 200, half * 4, 202);
      ctx.clip();
    }
    ctx.translate(r.x + (inCostume(g, r) ? 0 : r.face * half), r.y + (wet ? 9 : 0));
    if (inCostume(g, r)) drawInCostume(ctx, g, r);
    else {
      ctx.scale(RAIDER_SCALE, RAIDER_SCALE);
      drawRaider(ctx, r.kind, pose);
    }
    ctx.restore();
    if (wet) drawPaddling(ctx, r, view.tick);
  }
  if (isStaring(g, r)) {
    ctx.save();
    ctx.translate(r.x + r.face * half, r.y);
    ctx.scale(r.face * RAIDER_SCALE, RAIDER_SCALE);
    drawAgog(ctx, g, r, pose);
    ctx.restore();
  }
  // The moth is drawn lower than the rest of what flies, for being so big.
  const aloft = r.kind === "moth" ? 16 : 30;
  const top = r.y - raiderHeight(r.kind) * RAIDER_SCALE - (pose.flying ? aloft : pose.bird ? 12 : 0) * z * RAIDER_SCALE - 10 - (inCostume(g, r) ? TALLER : 0);
  if (r.stunUntil > g.tick)
    for (let i = 0; i < 2; i++) {
      const a = view.tick * 0.14 + i * Math.PI;
      drawStar(ctx, r.x + Math.cos(a) * 12, top + 4 + Math.sin(a) * 4, 4, STRAW);
    }
  if (def.boss) drawBar(ctx, r.x, top - 6, 64, r.hp / r.max, STRAW);
  else if (r.max >= 20 && r.hp < r.max) {
    const left = Math.max(0, Math.round((r.hp / r.max) * 34));
    stamp(
      ctx,
      findSprite(BAR + left) ?? makeSprite(BAR + left, { left: 19, right: 19, up: 2, down: 7 }, (c) => drawBar(c, 0, 0, 34, left / 34, BARN)),
      r.x,
      top - 6,
      k,
    );
  }
  if (r.burnUntil > g.tick) drawFlame(ctx, r.x - r.face * half * 0.3, r.y - raiderHeight(r.kind) * RAIDER_SCALE * 0.55 - (pose.flying ? aloft * z * RAIDER_SCALE : 0), 9, view.tick + r.id * 5);
  drawToken(ctx, g, r, half, raiderHeight(r.kind) * RAIDER_SCALE, pose.flying ? aloft * z * RAIDER_SCALE : 0, view.tick);
  if (r.balk > g.tick) drawStartled(ctx, g, r, top);
  if (r.spookUntil > g.tick) stamp(ctx, frightSprite(), r.x + half * 0.7, top + 4, k);
  if (isMarked(g, r)) stamp(ctx, aweSprite(), r.x - (r.spookUntil > g.tick ? half * 0.7 : 0), top - (def.boss ? 20 : 4), k);
}

/** How fast each kind of shot spins. The ones that are not here point the way they are going. */
const SPIN: Partial<Record<ShotKind, number>> = { egg: 0.3, honey: 0.18, clod: 0.2, stone: 0.4 };
const SPINS = 32;
const HEADINGS = 128;

function shotSprite(g: Game, shot: Shot): Sprite {
  const { kind } = shot;
  const spin = SPIN[kind];
  const frame = spin ? frameAt((g.tick + shot.id) * spin, SPINS) : frameAt(Math.atan2(shot.vy, shot.vx), HEADINGS);
  const big = kind === "egg" && shot.dmg > 1;
  const key = SHOT + ((SHOT_KINDS.indexOf(kind) * HEADINGS + frame) * 2 + (big ? 1 : 0));
  const had = findSprite(key);
  if (had) return had;
  const size = kind === "quill" ? 3 : kind === "egg" ? (big ? 4 : 3.1) : 4.2;
  const r = size * (kind === "quill" ? 3.6 : 1.5);
  return makeSprite(key, { left: r, right: r, up: r, down: r }, (ctx) => {
    if (!spin) ctx.rotate((frame / HEADINGS) * TURN);
    drawShot(ctx, kind, size, spin ? ((frame / SPINS) * TURN) / spin : 0);
  });
}

/** The yard with every lantern's light on it, and the dark round them at night, or the fog, painted again only when one is put down, sold or turned up. */
function litYard(g: Game, backdrop: Backdrop, k: number): HTMLCanvasElement {
  const fog = isOn(g, "fog");
  const storm = !fog && isStormy(g);
  const night = !fog && isDim(g);
  let lamps = "";
  for (const b of g.towers) {
    if (b.kind === "dot") lamps += `${b.x},${b.y},${b.s.range},${lightOf(b)};`;
  }
  tendHay(g, backdrop, k, (ctx) => paintYard(ctx, g.map, isOn(g, "moon")));
  const back = thawedYard(g, backdrop, k);
  if (!lamps && !night && !fog) return back;
  lamps += firesKey(g);
  lamps += fog ? "fog" : storm ? "storm" : night ? "night" : "";
  const lit = (backdrop.lit ??= { c: blank(backdrop.back.width, backdrop.back.height).canvas, lamps: "none yet" });
  if (lit.lamps === lamps) return lit.c;
  lit.lamps = lamps;
  const ctx = lit.c.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(back, 0, 0);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  if (night || fog) paintGloom(ctx, k, g.towers.filter((b) => b.kind === "dot").map((b) => ({ x: b.x, y: b.y, r: lightOf(b) })), fog ? MURK : storm ? stormGloom(g.map) : undefined);
  if (storm) paintStorm(ctx, g.map);
  const glow = Math.max(lampGlow(g.map), fog ? 0.2 : 0);
  for (const b of g.towers) {
    if (b.kind !== "dot" || b.dimUntil) continue;
    const light = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.s.range);
    light.addColorStop(0, `rgba(255,226,140,${glow})`);
    light.addColorStop(0.75, `rgba(255,226,140,${glow * 0.55})`);
    light.addColorStop(1, "rgba(255,226,140,0)");
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.s.range, 0, Math.PI * 2);
    ctx.fill();
  }
  return lit.c;
}

/** Under everybody's feet: how far whoever is picked, or in hand, would reach, and the other rings and marks on the ground. */
function drawRings(ctx: Ctx, g: Game, view: View) {
  const { tick, ghost, fire } = view;
  const among = (kind: FlockId) => (YARDS[g.map].trees?.length && needsSight(kind) ? g.map : undefined);
  const picked = birdOf(g, view.selected);
  // Wren has no reach of her own, only her bird's.
  const chosen = picked && (hostOf(g, picked) ?? picked);
  if (chosen) {
    const reach = chosen.s.range || chosen.s.splash;
    if (isHector(chosen.kind)) drawRuns(ctx, g.map, chosen, chosen.s, tick);
    else if (reach) {
      const { x, y } = ringAt(g, chosen, reach);
      drawReach(ctx, x, y, reach, true, tick, among(chosen.kind));
    }
    drawTrying(ctx, g, view);
    drawFriend(ctx, g, chosen, tick);
  }
  const hearth = fire?.show ? fire : g.braziers.find((z) => z.id === view.selected);
  if (hearth) {
    drawMelt(ctx, g.map, hearth, tick);
    drawReach(ctx, hearth.x, hearth.y, BRAZIER.reach, !fire || fire.ok, tick);
  }
  const { straw } = view;
  const him = straw?.show ? straw : straw || view.selected === HIM ? g.scarecrow : null;
  if (him) {
    const ok = !straw?.show || straw.ok;
    // Before a storm it is how far the lightning goes that matters.
    if (isBrewing(g)) drawStormRing(ctx, g, him, true, ok, tick);
    else drawReach(ctx, him.x, him.y, NOTICED, ok, tick);
    if (ok) drawStops(ctx, g, him);
  } else if (g.scarecrow && isStormy(g)) drawStormRing(ctx, g, g.scarecrow, false, true, tick);
  if (ghost?.show) {
    const { kind, spot } = ghost;
    const { reach } = reachOf(g, kind, spot, view.moving);
    if (isHector(kind)) drawWouldRoll(ctx, g, kind, spot, tick, view.moving);
    else if (reach) {
      const { x, y } = ringAt(g, { kind, x: spot.x, y: spot.y }, reach);
      drawReach(ctx, x, y, reach, spot.ok, tick, among(kind));
    }
  }
  if (ghost) drawWouldBe(ctx, g, ghost, tick, view.moving);
  if (ghost && FLOCK[ghost.kind].ground === "back") drawPerches(ctx, g, tick, view.moving);
  drawBackDoor(ctx, g);
  drawLogs(ctx, g);
  drawRoute(ctx, g);
  drawFlight(ctx, g);
  drawLamps(ctx, g, tick);
  drawWayOpen(ctx, g, tick);
  drawWayThrough(ctx, g, tick);
  drawBurrows(ctx, g, tick, view.now);
  drawBedRings(ctx, g, him && (!straw?.show || straw.ok) ? him : null, tick);
  drawFlyway(ctx, g);
  if (view.pen) drawWouldGo(ctx, view.pen, view.now);
  if (ghost && FLOCK[ghost.kind].ground === "grass")
    for (const [i, bale] of YARDS[g.map].bales.entries()) {
      if (hayLeft(g, i) > 0 && !g.towers.some((b) => onBale(g.map, b) && Math.hypot(b.x - bale.x, b.y - bale.y) < 40)) drawBaleRing(ctx, bale, tick);
    }
  for (const r of g.raiders) {
    const reach = WARNS[r.kind];
    if (!reach || r.windup <= 0) continue;
    ctx.strokeStyle = "rgba(181,57,44,0.75)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r.x, r.y, reach, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawTelling(ctx, g, tick);
  drawStop(ctx, g, tick);
  drawErrand(ctx, g, view.dog, view.now);
}

/** Everybody and everything that stands in the yard, nearest the front last. What flies goes over everybody, and what is underground under them. */
function drawEverybody(ctx: Ctx, g: Game, view: View, tide: number) {
  const { k, tick } = view;
  const things: { y: number; draw(): void }[] = [];
  const add = (y: number, draw: () => void) => things.push({ y, draw });
  for (const b of g.towers) {
    if (FLOCK[b.kind].goes)
      add(b.y - 0.5, () => {
        const y = b.y - liftOf(g.map, b);
        drawHome(ctx, b, b.x, y, k, "back");
        if (b.out) drawHome(ctx, b, b.x, y, k, "front");
      });
    add(!b.out ? b.y : b.kind === "owl" ? b.out.y + 420 : b.out.y, () => {
      // One being moved is still there until she is put down, but only just.
      if (b === view.moving) ctx.globalAlpha = 0.35;
      drawOwner(ctx, g, b);
      drawBird(ctx, g, b, view);
      drawOwnerOnBack(ctx, g, b);
      drawOnBack(ctx, g, b, view);
      ctx.globalAlpha = 1;
      if (tide) drawSoaked(ctx, g, b, tide, tick);
    });
  }
  for (const z of g.braziers)
    add(z.y, () => {
      if (z.id === view.selected) drawHearthRing(ctx, z);
      drawBrazier(ctx, z, tick);
    });
  things.push(...dogThings(ctx, g, tick, !!view.dog));
  things.push(...pumpkinThings(ctx, g));
  things.push(...gateThings(ctx, g, view.now));
  things.push(...wicketThings(ctx, g, view.now));
  things.push(...cropThings(ctx, g, k, tick, view.now, washOf(g.map, isOn(g, "moon"))));
  things.push(...windThings(ctx, g, tick));
  things.push(...railwayThings(ctx, g, (i, x, y, front) => stamp(ctx, vehicleSprite(i, g.map, front), x, y, k)));
  const him = g.scarecrow;
  if (him)
    add(him.y, () => {
      if (view.selected === HIM) drawHearthRing(ctx, him);
      if (view.straw?.show) ctx.globalAlpha = 0.35;
      drawHim(ctx, g, him, tick);
      ctx.globalAlpha = 1;
    });
  const { cart } = g;
  if (cart)
    add(cart.y - 1, () => {
      drawCart(ctx, cart);
      if (tide) drawWetWheels(ctx, g, cart, tide, tick);
    });
  const { chick } = g;
  // A little nearer the front than she is, or she would be lost in a crowd.
  if (chick && !chick.by) add(chick.y + 7, () => drawLost(ctx, g, chick, tick));
  for (const r of g.raiders) {
    // Over the next few behind him, or they would hide her.
    if (r.chick) add(r.y + 34, () => drawOnHisBack(ctx, r, tick));
    if (isUnder(g, r)) drawRaiderAt(ctx, g, r, view);
    else if (isRiding(r)) add(r.y, () => drawRider(ctx, g, r, (as) => drawRaiderAt(ctx, g, as, view)));
    else
      add(r.y + (isFlying(g, r) || r.leap ? 400 : inCostume(g, r) ? 4 : 0), () => {
        drawRaiderAt(ctx, g, r, view);
        if (r.bird) drawAfterHim(ctx, r, tick);
        if (tide) drawWading(ctx, g, r, SIZE[r.kind].nose * SIZE[r.kind].z * RAIDER_SCALE, tide, tick);
      });
  }
  for (const r of flyingIn(g)) add(r.y + 400, () => drawRaiderAt(ctx, g, r, view));
  YARDS[g.map].trees?.forEach((t, i) => add(t.y, () => drawTree(ctx, shaken(g, t, i, tick), i, k, washOf(g.map, isOn(g, "moon")), isOn(g, "fog") ? MURK : stormMurk(g), isWinter(g.map))));
  if (YARDS[g.map].loft !== undefined) add(BEAMS_AT, () => drawBeams(ctx, g, k, tick));
  things.sort((a, b) => a.y - b.y);
  for (const thing of things) thing.draw();
}

function drawShots(ctx: Ctx, g: Game, view: View) {
  for (const shot of g.shots) {
    if (!shot.lob) {
      if (shot.s.burn) drawFlame(ctx, shot.x, shot.y + 3, 6, view.tick);
      stamp(ctx, shotSprite(g, shot), shot.x, shot.y, view.k);
      continue;
    }
    // A boot goes up and over, with its shadow on the ground below.
    const t = shot.lob.t / shot.lob.T;
    oval(ctx, shot.lob.sx + (shot.lob.tx - shot.lob.sx) * t, shot.lob.sy + 30 + (shot.lob.ty - shot.lob.sy - 30) * t, 7, 3, "rgba(20,8,2,0.25)");
    ctx.save();
    ctx.translate(shot.x, shot.y);
    drawShot(ctx, "boot", bootSize(shot), shot.lob.t * (shot.lob.tx > shot.lob.sx ? 1 : -1));
    ctx.restore();
  }
}

/** The bird or the brazier about to be put down, over everything else, and what there is to say about where. */
function drawInHand(ctx: Ctx, g: Game, view: View, said: ReturnType<typeof drawHopes> | null) {
  const { ghost, fire, tick, words, k } = view;
  const say = (what: string, x: number, y: number) =>
    text(ctx, what, Math.max(150 * words, Math.min(WIDTH - 150 * words, x)), Math.max(40, y), 17 * words, CREAM, "center", 600, 2);
  if (ghost?.show) {
    const { kind, spot } = ghost;
    const def = FLOCK[kind];
    const lift = liftOf(g.map, { kind, x: spot.x, y: spot.y });
    ctx.save();
    ctx.globalAlpha = spot.ok ? 0.85 : 0.5;
    const post = kind === "owl" ? POST : 0;
    if (def.goes) drawHome(ctx, { kind, out: null }, spot.x, spot.y - lift, k, "back");
    const seat = def.ground === "back" ? inHandSeat(g, spot) : { x: spot.x, y: spot.y - lift - post, face: 1 };
    ctx.translate(seat.x, seat.y);
    ctx.scale(seat.face * BIRD_SCALE * def.size, BIRD_SCALE * def.size);
    drawChicken(ctx, def, idlePose(tick, 1), spot.ok ? undefined : flashPalette(def));
    ctx.restore();
    const says = spot.ok ? said?.says || reachOf(g, kind, spot, view.moving).note : spot.why;
    if (says) say(says, spot.x, spot.ok && said ? said.y : spot.y - lift - 70);
  }
  if (fire?.show) {
    ctx.globalAlpha = fire.ok ? 0.85 : 0.5;
    drawBrazier(ctx, fire, tick);
    ctx.globalAlpha = 1;
    if (fire.why) say(fire.why, fire.x, fire.y - 62);
  }
  const { straw } = view;
  if (straw?.show) {
    ctx.globalAlpha = straw.ok ? 0.85 : 0.5;
    drawHim(ctx, g, straw, tick);
    ctx.globalAlpha = 1;
    if (straw.why) say(straw.why, straw.x, straw.y - 88);
  }
}

export function drawScene(ctx: Ctx, g: Game, view: View) {
  const { k, tick, backdrop, ghost } = view;
  setSpriteScale(k);
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(litYard(g, backdrop, k), 0, 0);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  drawOut(ctx, g);
  drawGoldNest(ctx, g, tick);
  const tide = drawRiver(ctx, g, backdrop, tick, !!view.moving || isBuilding(g));
  drawDam(ctx, g, backdrop, tick);
  drawNewIce(ctx, g);
  drawGrass(ctx, g, tick);
  drawSea(ctx, g, tick);
  drawBoats(ctx, g, tick);
  drawFlare(ctx, g);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  drawSplashes(ctx, g, tick);
  drawRings(ctx, g, view);
  for (const r of g.raiders) if (RAIDERS[r.kind].reek) drawHaze(ctx, r, tick, k);
  const stampAt = (s: Sprite, x: number, y: number, flip?: boolean) => stamp(ctx, s, x, y, k, flip);
  drawFallen(ctx, g, tick, stampAt);
  drawNests(ctx, g, tick, stampAt);
  drawLine(ctx, g, tick, false);
  drawEverybody(ctx, g, view, tide);
  drawLine(ctx, g, tick, true);
  drawGoldThief(ctx, g, tick);
  const quarry = raiderOf(g, view.selected);
  if (quarry) drawPicked(ctx, g, quarry);
  for (const b of g.towers) if (FLOCK[b.kind].ground === "water") drawRipple(ctx, b.x, b.y + 6, 44, tick + b.id * 13);
  drawShots(ctx, g, view);
  drawRain(ctx, g, backdrop, tick);
  drawGusts(ctx, g, tick);
  if (isOn(g, "fog")) drawMist(ctx, tick);
  drawStorm(ctx, g, tick);
  drawMarks(g, tick, stampAt);
  drawChickMark(g, tick, stampAt);
  drawPicking(ctx, g, tick);
  drawEggRings(ctx, g, view.now, (b) => liftOf(g.map, b));
  drawArrows(ctx, g, view);
  view.particles.draw(ctx, view.words);
  drawFlakes(ctx, g.map, tick);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // The hedge goes over whatever is still coming out of it.
  ctx.drawImage(backdrop.front, Math.round(backdrop.frontX * k), 0);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const said = ghost ? drawHopes(ctx, g, ghost, tick, view.words, view.moving) : null;
  drawGaps(ctx, g);
  drawInHand(ctx, g, view, said);
  if (view.pen) drawInPen(ctx, view.pen, view.words);
}
