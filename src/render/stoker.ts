import { CREAM, INK, STRAW, STRAW_DEEP } from "../palette";
import { legs, tri, type RaiderPose } from "./critters";
import { oval } from "./things";

// Stoker, the old badger off the railway: black with soot up to the elbows, in a driver's cap and a red neckerchief, with
// his shovel over his shoulder. Facing right with his feet on the ground line, as they all are.

type Ctx = CanvasRenderingContext2D;
type Tint = (hex: string) => string;

const COAT = "#6d665f";
const COAT_LIT = "#8d857c";
const COAT_DEEP = "#38322e";
const FACE = "#f1eadd";
const CLOTH = "#2f4463";
const CLOTH_LIT = "#45608a";
const CLOTH_DEEP = "#21314a";
const SCARF = "#c5392f";
const SCARF_DEEP = "#8f2820";

/** The shovel, with its handle through the origin and the blade away from it. */
function shovel(ctx: Ctx, c: Tint) {
  ctx.lineCap = "round";
  ctx.strokeStyle = c("#6a4526");
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-19, 0);
  ctx.stroke();
  ctx.strokeStyle = c("#a8743f");
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(12, -0.5);
  ctx.lineTo(-19, -0.5);
  ctx.stroke();
  ctx.fillStyle = c("#4d5158");
  ctx.beginPath();
  ctx.moveTo(-17, -2.6);
  ctx.lineTo(-20, -5.8);
  ctx.quadraticCurveTo(-30, -6.4, -32, -3.6);
  ctx.lineTo(-32, 3.6);
  ctx.quadraticCurveTo(-30, 6.4, -20, 5.8);
  ctx.lineTo(-17, 2.6);
  ctx.closePath();
  ctx.fill();
  oval(ctx, -25.4, -1.4, 5, 2.6, c("#7e858d"));
  // Still with some coal on it.
  oval(ctx, -26, -4.8, 3, 2.2, c("#1d191a"));
  oval(ctx, -22.6, -5.6, 2.2, 1.8, c("#2b2627"));
  oval(ctx, -26.6, -5.6, 0.9, 0.6, c("#5d5558"));
}

export function stoker(ctx: Ctx, p: RaiderPose, c: Tint) {
  const run = Math.sin(p.stride) * 0.8;
  const lunge = p.bite >= 0 ? Math.sin(p.bite * Math.PI) : 0;
  // On his handcar he has hold of the handle, and goes up and down with it.
  const pump = p.windup ?? 0;
  const rides = pump > 0;
  const dip = rides ? (pump - 0.5) * 5 : 0;
  legs(ctx, [-8, 6.6], -7, 7.4, rides ? 0.5 : p.stride, c("#2b2622"), c("#1c1815"), 5);
  if (!rides) {
    ctx.save();
    ctx.translate(4.5, -21.6 + run * 0.4);
    ctx.rotate(0.36 + run * 0.02);
    shovel(ctx, c);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(0, run * 0.25 + dip * 0.5);
  // A short brush of a tail, and a great low barrel of a body.
  oval(ctx, -16.6, -11.6, 5, 3.4, c(COAT_LIT), -0.5);
  oval(ctx, -1.4, -15, 15.6, 10.6, c(COAT));
  oval(ctx, -4, -20.4, 10.6, 4.6, c(COAT_LIT), -0.08);
  oval(ctx, 1, -7.6, 12.4, 4, c(COAT_DEEP));
  // His waistcoat, that has not buttoned for years.
  ctx.fillStyle = c(CLOTH);
  ctx.beginPath();
  ctx.moveTo(-8.6, -24.4);
  ctx.quadraticCurveTo(2, -28.6, 10.4, -23.4);
  ctx.quadraticCurveTo(12.4, -15, 8.6, -7);
  ctx.quadraticCurveTo(0, -4.6, -7.4, -6.6);
  ctx.quadraticCurveTo(-11.4, -15, -8.6, -24.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(CLOTH_LIT);
  ctx.beginPath();
  ctx.moveTo(-7.6, -24);
  ctx.quadraticCurveTo(0, -27.4, 7, -25);
  ctx.quadraticCurveTo(0, -23.4, -8.8, -19.6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c(CLOTH_DEEP);
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-6.4, -11.6);
  ctx.lineTo(0.2, -10.8);
  ctx.stroke();
  for (const [x, y] of [
    [8.2, -18.4],
    [8.6, -13.4],
    [7.8, -8.8],
  ])
    oval(ctx, x, y, 1.1, 1.1, c(STRAW));
  // A watch chain, for the timetable.
  ctx.strokeStyle = c(STRAW);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(8, -13.4);
  ctx.quadraticCurveTo(4.4, -8.4, 0.4, -11.6);
  ctx.stroke();
  // The arm: up to the shovel, or out to the handle.
  ctx.strokeStyle = c("#2b2622");
  ctx.lineWidth = 5;
  ctx.beginPath();
  if (rides) {
    ctx.moveTo(3, -18.6);
    ctx.quadraticCurveTo(8, -13.4, 17, -12.4 + dip * 1.6);
  } else {
    ctx.moveTo(0.6, -18);
    ctx.quadraticCurveTo(5.6, -13.4, 8.4, -20.4 + run * 0.3);
  }
  ctx.stroke();
  if (rides) oval(ctx, 18, -12.4 + dip * 1.6, 3, 2.7, c("#463e39"));
  else oval(ctx, 8.6, -21, 2.9, 2.7, c("#463e39"));
  ctx.restore();
  // Head: the white face with a black stripe through each eye, and smuts on it.
  ctx.save();
  ctx.translate(lunge * 3.4, lunge * 1.8 + run * 0.2 + dip * 0.7);
  oval(ctx, 8.4, -29.4, 2.8, 2.7, c("#2b2622"));
  oval(ctx, 8.8, -29.2, 1.3, 1.2, c(FACE));
  oval(ctx, 13.6, -23.4, 8.6, 7, c(FACE));
  oval(ctx, 19.6, -20.8, 5, 3.7, c(FACE), 0.12);
  ctx.fillStyle = c("#2b2622");
  ctx.beginPath();
  ctx.moveTo(23, -22);
  ctx.quadraticCurveTo(16.4, -28.4, 6.2, -27.4);
  ctx.quadraticCurveTo(5.2, -23.2, 8.2, -20.6);
  ctx.quadraticCurveTo(15.6, -21, 23, -20.4);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 10.6, -17.4, 2.4, 1.1, c("#b8afa1"), 0.2);
  oval(ctx, 18, -18.4, 1.6, 0.8, c("#b8afa1"), -0.1);
  if (lunge > 0.25) tri(ctx, c("#7d2a22"), 15.6, -17.8, 22.4, -18.2, 17, -14.8 + lunge);
  else {
    ctx.strokeStyle = c("#5a4a43");
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(22.4, -18.6);
    ctx.quadraticCurveTo(18.8, -16.8, 15.8, -18.2);
    ctx.stroke();
  }
  oval(ctx, 23.6, -21.6, 2.1, 1.7, INK);
  oval(ctx, 23, -22.3, 0.7, 0.5, c("#8d857c"));
  oval(ctx, 15.4, -24, 1.7, 1.6, c(CREAM));
  oval(ctx, 15.9, -23.8, 1, 1.1, INK);
  ctx.strokeStyle = c("#120e0d");
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(12.8, -26.8);
  ctx.lineTo(17.8, -25.6);
  ctx.stroke();
  // Neckerchief.
  ctx.fillStyle = c(SCARF_DEEP);
  ctx.beginPath();
  ctx.moveTo(3.6, -23.6);
  ctx.quadraticCurveTo(-2.6, -22 - run * 0.5, -5.6, -17.6 - run * 0.7);
  ctx.quadraticCurveTo(0, -17, 5.4, -19);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c(SCARF);
  ctx.beginPath();
  ctx.moveTo(3.2, -24.6);
  ctx.quadraticCurveTo(7.4, -17.6, 14.8, -16.4);
  ctx.quadraticCurveTo(12.4, -11.6, 9.2, -12.4);
  ctx.quadraticCurveTo(3.4, -15.4, 1.6, -21.4);
  ctx.closePath();
  ctx.fill();
  for (const [x, y] of [
    [5.2, -18.8],
    [8.8, -15.4],
    [11.4, -14.6],
  ])
    oval(ctx, x, y, 0.8, 0.8, c(CREAM));
  // The cap: a soft top, a band with a badge on it, and a shiny peak.
  ctx.fillStyle = c(CLOTH_DEEP);
  ctx.beginPath();
  ctx.moveTo(5.4, -28.8);
  ctx.quadraticCurveTo(2.6, -36.4, 10.4, -37.6);
  ctx.quadraticCurveTo(20, -38, 20.6, -32.8);
  ctx.quadraticCurveTo(20, -30.2, 18.4, -28);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 11.4, -34.8, 7.6, 2.4, c(CLOTH), 0.06);
  ctx.fillStyle = c("#17110f");
  ctx.beginPath();
  ctx.moveTo(5.2, -30.8);
  ctx.quadraticCurveTo(12, -32.4, 19.6, -30.4);
  ctx.lineTo(18.8, -27.4);
  ctx.quadraticCurveTo(12, -29.4, 5.4, -27.6);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14.6, -28.8);
  ctx.quadraticCurveTo(21.6, -29.8, 25, -25.6);
  ctx.quadraticCurveTo(20, -26.6, 15, -26.4);
  ctx.closePath();
  ctx.fill();
  oval(ctx, 20.4, -27.8, 1.9, 0.6, c("#6d665f"), 0.4);
  oval(ctx, 15.2, -30.6, 1.9, 1.9, c(STRAW_DEEP));
  oval(ctx, 15, -30.9, 1.2, 1.2, c(STRAW));
  ctx.restore();
}
