import { memo, useEffect, useRef } from "react";
import type { FlockId, RaiderId } from "../game/types";
import { FLOCK } from "../game/flock";
import { HEIGHT, WIDTH } from "../game/yards";
import { paintBeams } from "../render/barn";
import { paintCrops } from "../render/beds";
import { RIGS } from "../render/chicken";
import { paintYard } from "../render/field";
import { paintGate } from "../render/gate";
import { paintWind } from "../render/wind";
import { paintRailway } from "../render/railway";
import { drawBirdPicture, drawRaiderPicture, raiderRoom } from "../render/pose";

// Small still pictures of birds, raiders and yards, each on a canvas of its own.

/** A canvas that is painted when it appears, and again if `of` is something else, which is whatever it is a picture of. `sharp` is pixels to a unit, and `loose` is for one that is as big as the page wants it. */
export function Drawing({ w, h, sharp = 3, of, className, loose, paint }: { w: number; h: number; sharp?: number; of?: string | number; className?: string; loose?: boolean; paint(ctx: CanvasRenderingContext2D): void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    // This wipes it clean as well.
    canvas.width = w * sharp;
    canvas.height = h * sharp;
    ctx.scale(sharp, sharp);
    paint(ctx);
  }, [w, h, sharp, of]);
  return <canvas ref={ref} className={className} width={w * sharp} height={h * sharp} style={loose ? undefined : { width: w, height: h }} aria-hidden="true" />;
}

interface Props<Kind> {
  kind: Kind;
  w: number;
  h: number;
  className?: string;
}

export const BirdPicture = memo(function BirdPicture({ kind, w, h, className }: Props<FlockId>) {
  const paint = (ctx: CanvasRenderingContext2D) => {
    const def = FLOCK[kind];
    const rig = RIGS[def.breed];
    const tall = (rig.tall ?? rig.hipY + rig.bodyUp + rig.headUp + rig.headR * (1.3 + def.look.comb * 0.5)) * def.size;
    const wide = (rig.wide ?? rig.rx * 2 + (def.look.tail === "plume" ? 34 : 14) + rig.headR) * def.size;
    const scale = Math.min((h - 6) / tall, (w - 4) / wide);
    ctx.translate(w / 2 + (def.look.tail === "plume" ? 6 : -(rig.mid ?? 0)) * scale, h - 4);
    drawBirdPicture(ctx, kind, scale);
  };
  return <Drawing w={w} h={h} of={kind} className={className} paint={paint} />;
});
export const RaiderPicture = memo(function RaiderPicture({ kind, w, h, className }: Props<RaiderId>) {
  const paint = (ctx: CanvasRenderingContext2D) => {
    const room = raiderRoom(kind);
    const scale = Math.min((w - 4) / (room.half * 2), (h - 4) / room.tall);
    ctx.translate(w / 2, h - 3);
    drawRaiderPicture(ctx, kind, scale);
  };
  return <Drawing w={w} h={h} of={kind} className={className} paint={paint} />;
});

/** The card on the title of something that is not a yard. It is tall and narrow, so the picture is drawn smaller to get all of it in. */
const CARD = { w: 270, h: 460 };
export const CardPicture = ({ paint, sharp = 1.5 }: { paint(ctx: CanvasRenderingContext2D, w: number, h: number): void; sharp?: number }) => (
  <Drawing {...CARD} sharp={sharp} loose className="way-picture" paint={(ctx) => paint(ctx, CARD.w, CARD.h)} />
);

/** Yards waiting to be painted. One of them takes as long as a frame or more, so they are done one at a time and the page does not wait for them. */
const waiting: (() => void)[] = [];
let painting = false;
function paintNext() {
  waiting.shift()?.();
  painting = waiting.length > 0;
  if (painting) requestAnimationFrame(paintNext);
}

/** Pixels to a unit in a yard's picture, which is a good deal bigger than the others. */
const YARD_SHARP = 2;

/** `first` is for the one that matters most, which goes to the front of the queue, and `over` paints whatever else is in it. */
export const YardPicture = memo(function YardPicture({ map, w, first, over }: { map: number; w: number; first?: boolean; over?(ctx: CanvasRenderingContext2D): void }) {
  const h = Math.round((w * HEIGHT) / WIDTH);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const paint = () => {
      const canvas = ref.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      canvas.width = w * YARD_SHARP;
      canvas.height = h * YARD_SHARP;
      ctx.scale(canvas.width / WIDTH, canvas.width / WIDTH);
      paintYard(ctx, map);
      paintBeams(ctx, map);
      paintGate(ctx, map);
      paintCrops(ctx, map);
      paintWind(ctx, map);
      paintRailway(ctx, map);
      over?.(ctx);
    };
    if (first) waiting.unshift(paint);
    else waiting.push(paint);
    if (!painting) requestAnimationFrame(paintNext);
    painting = true;
    return () => {
      const i = waiting.indexOf(paint);
      if (i >= 0) waiting.splice(i, 1);
    };
  }, [map, w, h, first, over]);
  return <canvas ref={ref} width={w} height={h} aria-hidden="true" />;
});
