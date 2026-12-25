import type { Side } from "../game/duel";
import { FLOCK } from "../game/flock";
import { CREAM, INK, STRAW } from "../palette";
import { REST, drawChicken } from "./chicken";
import { thief } from "./fox";
import { fillRound, oval } from "./things";

// Pictures for two players: a hen and a fox, each in the scarf of whoever they belong to, and the card on the title.

type Ctx = CanvasRenderingContext2D;

/** Each player's colour: what is behind them, darker, and their scarf. The stylesheet has the first two as well (duel.css). */
export const COLOURS: readonly { back: string; deep: string; scarf: string }[] = [
  { back: "#b5392c", deep: "#7d2a22", scarf: "#e2402f" },
  { back: "#3a6ea5", deep: "#24496f", scarf: "#3d8be0" },
];

/** A pale moon behind somebody, so that a red comb shows up on red. */
export const drawDisc = (ctx: Ctx, r: number) => oval(ctx, 0, -50, r, r, "#f7dfa6");

/** A hen on guard, looking to the right, with the origin between her feet. She is some 100 high. */
export function drawGuard(ctx: Ctx, side: Side) {
  const { scarf, deep } = COLOURS[side];
  // The ends of it fly out behind her.
  ctx.fillStyle = deep;
  ctx.beginPath();
  ctx.moveTo(-2, -66);
  ctx.quadraticCurveTo(-26, -80, -44, -70);
  ctx.lineTo(-38, -59);
  ctx.quadraticCurveTo(-22, -66, -4, -57);
  ctx.fill();
  drawChicken(ctx, FLOCK.henrietta, { ...REST, eye: "angry", hx: 3, wing: -0.2 });
  ctx.fillStyle = scarf;
  ctx.beginPath();
  ctx.moveTo(-9, -69);
  ctx.quadraticCurveTo(8, -58, 27, -65);
  ctx.quadraticCurveTo(31, -58, 27, -53);
  ctx.quadraticCurveTo(6, -45, -13, -58);
  ctx.quadraticCurveTo(-14, -65, -9, -69);
  ctx.fill();
}

/** A fox off home with an egg, going to the right, as high as the hen. */
export function drawFox(ctx: Ctx, side: Side) {
  ctx.save();
  ctx.scale(3, 3);
  thief(ctx, COLOURS[side].scarf);
  ctx.restore();
}

/** Straws of light from a place, for something to be going on behind them. */
function rays(ctx: Ctx, x: number, y: number, colour: string) {
  ctx.fillStyle = colour;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 600, y + Math.sin(a) * 600);
    ctx.lineTo(x + Math.cos(a + 0.33) * 600, y + Math.sin(a + 0.33) * 600);
    ctx.fill();
  }
}

/** The phone that goes from the one to the other, with a yard on it. The origin is the middle of it. */
export function drawPhone(ctx: Ctx) {
  fillRound(ctx, -46, -28, 92, 56, 11, INK);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-37, -22, 74, 44);
  ctx.clip();
  ctx.fillStyle = "#7cbf5f";
  ctx.fillRect(-37, -22, 74, 44);
  ctx.strokeStyle = "#e0a86c";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-40, 12);
  ctx.lineTo(-14, 12);
  ctx.lineTo(-14, -10);
  ctx.lineTo(16, -10);
  ctx.lineTo(16, 8);
  ctx.lineTo(42, 8);
  ctx.stroke();
  oval(ctx, 0, 9, 9, 5.5, "#5aa7c9");
  ctx.restore();
  oval(ctx, 41.5, 0, 1.6, 4.5, "#6d5a4e");
}

/** Drawn to fill a tall box: red over blue, a hen over a fox, and the phone in between. */
export function paintDuelCard(ctx: Ctx, w: number, h: number) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const [red, blue] = COLOURS;
  const [left, right] = [h * 0.57, h * 0.43];
  ctx.fillStyle = red.back;
  ctx.fillRect(0, 0, w, h);
  rays(ctx, w * 0.45, h * 0.27, "rgba(255,220,170,0.13)");
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, left);
  ctx.lineTo(w, right);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.clip();
  ctx.fillStyle = blue.back;
  ctx.fillRect(0, 0, w, h);
  rays(ctx, w * 0.5, h * 0.78, "rgba(210,235,255,0.14)");
  ctx.restore();
  ctx.save();
  ctx.translate(w * 0.45, h * 0.395);
  ctx.scale(1.45, 1.45);
  drawDisc(ctx, 60);
  oval(ctx, 0, 1, 46, 6, "rgba(20,8,20,0.25)");
  drawGuard(ctx, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(w * 0.52, h * 0.895);
  ctx.scale(-1.42, 1.42);
  drawDisc(ctx, 60);
  oval(ctx, 0, 1, 46, 6, "rgba(20,8,20,0.25)");
  drawFox(ctx, 1);
  ctx.restore();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-9, left + 4);
  ctx.lineTo(w + 9, right - 4);
  ctx.stroke();
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(Math.atan2(right - left, w));
  ctx.scale(1.12, 1.12);
  fillRound(ctx, -52, -34, 104, 68, 16, STRAW);
  drawPhone(ctx);
  ctx.restore();
}
