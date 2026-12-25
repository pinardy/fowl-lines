import { useEffect, useRef, type PointerEvent } from "react";
import type { Game, KitId } from "../game/types";
import { fencesLeft } from "../game/fencing";
import { KIT, nextThing, thingsLeft } from "../game/kit";
import { canSwing } from "../game/wicket";
import { YARDS } from "../game/yards";
import { drawThingPicture, signAt } from "../render/kit";
import { Hurdle, type Tool } from "./Fences";

// What there is to lay an open field out with: the tray, which has the shop's place for as long as it is open, and the gate
// in the yard, once there is one. What a finger does with it all is in Fences.tsx.

const NAMES: Record<Tool, string> = { fence: "Fence", pond: "Pond", mud: "Mud", hay: "Hay", gate: "Gate" };
/** What each is for, in a sentence. */
const FOR: Record<Tool, string> = {
  fence: "Raiders have to go round fences.",
  pond: "Puddles can swim in it. Raiders go round.",
  mud: "Slows whoever walks through it.",
  hay: "A bird up on it reaches further.",
  gate: "Tap it to open the short way. Shut it on them, and all but bosses turn back.",
};

const PICTURE = { w: 96, h: 66, sharp: 2 };

function Picture({ kind }: { kind: KitId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(PICTURE.sharp, 0, 0, PICTURE.sharp, 0, 0);
    ctx.clearRect(0, 0, PICTURE.w, PICTURE.h);
    drawThingPicture(ctx, kind, PICTURE.w, PICTURE.h);
  }, [kind]);
  return <canvas ref={ref} width={PICTURE.w * PICTURE.sharp} height={PICTURE.h * PICTURE.sharp} aria-hidden="true" />;
}

interface Hands {
  onPointerDown(e: PointerEvent): void;
  onPointerMove(e: PointerEvent): void;
  onPointerUp(e: PointerEvent): void;
  onPointerCancel(): void;
}

export function Tray({ g, tool, onTile, onDone }: { g: Game; tool: Tool; onTile(kind: Tool): Hands; onDone(): void }) {
  const fences = fencesLeft(g);
  const things = thingsLeft(g);
  const tile = (kind: Tool, left: number) => ({ className: `tile${kind === "fence" ? " wide" : ""}${left ? "" : " none"}${tool === kind ? " held" : ""}`, "aria-pressed": tool === kind, ...onTile(kind) });
  return (
    <div className="panel tray">
      <button {...tile("fence", fences)} aria-label={`Fences: ${fences} to put up. ${FOR.fence}`}>
        <Hurdle size={56} />
        <span>Fence</span>
        <b>{fences}</b>
      </button>
      <div className={`pick${things ? "" : " none"}`}>{things ? `Choose ${things}` : `1 more after round ${nextThing(g)}`}</div>
      <div className="tiles">
        {KIT.map((kind) => (
          <button key={kind} {...tile(kind, things)} aria-label={`${NAMES[kind]}. ${FOR[kind]}`}>
            <Picture kind={kind} />
            <span>{NAMES[kind]}</span>
          </button>
        ))}
      </div>
      <p className="blurb">{FOR[tool]}</p>
      <button className="done" onClick={onDone}>
        Done
      </button>
    </div>
  );
}

/** Over the gate in the yard, and its sign. There is nothing to see of it: they are in the yard (render/kit.ts), and this is what is tapped. */
export function WicketButton({ g, onSwing }: { g: Game; onSwing(): void }) {
  const at = YARDS[g.map].wicket;
  if (!at) return null;
  const { open } = g.wicket;
  const sign = signAt(at);
  const [left, right, top, bottom] = at.flat ? [at.x - 60, sign.x + 28, sign.y - 28, at.y + 16] : [at.x - 40, at.x + 40, sign.y - 28, at.y + 60];
  return (
    <button
      className="gate wicket"
      style={{ left, top, width: right - left, height: bottom - top }}
      onClick={onSwing}
      aria-disabled={!canSwing(g)}
      aria-label={open ? "Shut the gate" : "Open the gate"}
      title="G  Swing the gate"
    />
  );
}
