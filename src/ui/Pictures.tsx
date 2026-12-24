import { memo, useEffect, useRef } from "react";
import type { FlockId, RaiderId } from "../game/types";
import { FLOCK } from "../game/flock";
import { HEIGHT, WIDTH } from "../game/yards";
import { RIGS } from "../render/chicken";
import { paintYard } from "../render/field";
import { drawBirdPicture, drawRaiderPicture, raiderRoom } from "../render/pose";

// Small still pictures of birds, raiders and yards, each on a canvas of its own.

/** Pixels to a unit, so that they are sharp on any screen. */
const SHARP = 3;

/** A canvas that is painted when it appears, and again if anything in `deps` changes. */
function usePicture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, deps: unknown[]) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = w * SHARP;
    canvas.height = h * SHARP;
    ctx.setTransform(SHARP, 0, 0, SHARP, 0, 0);
    ctx.clearRect(0, 0, w, h);
    draw(ctx);
  }, [w, h, ...deps]);
  return ref;
}

interface Props<Kind> {
  kind: Kind;
  w: number;
  h: number;
  className?: string;
}

export const BirdPicture = memo(function BirdPicture({ kind, w, h, className }: Props<FlockId>) {
  const ref = usePicture(
    w,
    h,
    (ctx) => {
      const def = FLOCK[kind];
      const rig = RIGS[def.breed];
      const tall = (rig.hipY + rig.bodyUp + rig.headUp + rig.headR * (1.3 + def.look.comb * 0.5)) * def.size;
      const wide = (rig.wide ?? rig.rx * 2 + (def.look.tail === "plume" ? 34 : 14) + rig.headR) * def.size;
      const scale = Math.min((h - 6) / tall, (w - 4) / wide);
      ctx.translate(w / 2 + (def.look.tail === "plume" ? 6 : -(rig.mid ?? 0)) * scale, h - 4);
      drawBirdPicture(ctx, kind, scale);
    },
    [kind],
  );
  return <canvas ref={ref} className={className} style={{ width: w, height: h }} aria-hidden="true" />;
});
export const RaiderPicture = memo(function RaiderPicture({ kind, w, h, className }: Props<RaiderId>) {
  const ref = usePicture(
    w,
    h,
    (ctx) => {
      const room = raiderRoom(kind);
      const scale = Math.min((w - 4) / (room.half * 2), (h - 4) / room.tall);
      ctx.translate(w / 2, h - 3);
      drawRaiderPicture(ctx, kind, scale);
    },
    [kind],
  );
  return <canvas ref={ref} className={className} style={{ width: w, height: h }} aria-hidden="true" />;
});

export function YardPicture({ map, w }: { map: number; w: number }) {
  const h = Math.round((w * HEIGHT) / WIDTH);
  const ref = usePicture(
    w,
    h,
    (ctx) => {
      ctx.scale(w / WIDTH, w / WIDTH);
      paintYard(ctx, map);
    },
    [map],
  );
  return <canvas ref={ref} className="thumb" style={{ width: w, height: h }} aria-hidden="true" />;
}
