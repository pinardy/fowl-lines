import { useCallback, useEffect, useRef, useState, type MouseEvent, type MutableRefObject, type PointerEvent } from "react";
import type { Game, KitId, Laid, Point } from "../game/types";
import { fencesLeft, setFences, tryFences } from "../game/fencing";
import { putThing, takeUp, thingAt, thingsLeft, tryThing, tryWithout } from "../game/kit";
import { endsOf, fenceBetween, nearestFence, nearestPost, postAt, type Post } from "../game/openfield";
import { HEIGHT, WIDTH } from "../game/yards";
import { unlockAudio } from "../audio/sounds";
import type { FencePen } from "../render/meadow";
import type { Particles } from "../render/particles";
import { sound } from "./noises";
import { toStage, useFit } from "./stage";

// Fences, for an open field: the button they are taken from, and what a finger does with them. A tap puts up the nearest
// one, or takes it down. Drawn along, the finger leaves one between each post and the next, and going back takes them out
// of its hand again. Nothing is done until it is lifted, and until then the way the raiders would go is shown.
//
// Everything else there is to put down (see kit.ts) goes the same way: a tap on the grass puts it there, and a tap on one
// that is there takes it up. Dragged, one that is there comes along, and so does a new one off its card in the tray.

/** How much nearer the next post has to be before the finger counts as having got to it, or it would flicker halfway. */
const SURE = 14;
/** Begun this near a post, a line begins at that post, and not at the other end of the fence that is under the finger. */
const AT_POST = 30;

/** How far a finger goes before it is a drag and not a tap, and how far above it a bale is held, so that it can be seen. */
const DRAG = 12;
const LIFT = 46;

/** Milliseconds that the reason why not stays up once the finger has gone. */
const SAID_FOR = 1600;

interface Stroke {
  id: number;
  /** The fence it went down on, and where. */
  first: number;
  from: Point;
  /** The posts it has been by, once it has got to one. */
  posts: Post[];
}

/** What is in hand: fences, or one of the rest. */
export type Tool = "fence" | KitId;

/** Something other than a fence under a finger: where it was if it is there already, and whether it has been dragged. */
interface Carry {
  id: number;
  kind: KitId;
  had: Laid | null;
  x: number;
  y: number;
  moved: boolean;
}

const same = (a: Post, b: Post) => a[0] === b[0] && a[1] === b[1];

/** The next post for a finger that is drawing, or null while it is still nearest to the last. */
function onTo(last: Post, at: Point): Post | null {
  const next = nearestPost(at);
  if (same(next, last)) return null;
  const [a, b] = [postAt(last), postAt(next)];
  return Math.hypot(at.x - b.x, at.y - b.y) + SURE < Math.hypot(at.x - a.x, at.y - a.y) ? next : null;
}

/** Takes a line of posts on to another, by way of the ones between, or back to it if it has been there. */
function extend(posts: Post[], to: Post, at: Point) {
  const go = (p: Post) => {
    const been = posts.findIndex((q) => same(p, q));
    if (been >= 0) posts.splice(been + 1);
    else posts.push(p);
  };
  if (posts.some((p) => same(p, to))) return go(to);
  const gap = (p: Post) => Math.hypot(postAt(p).x - at.x, postAt(p).y - at.y);
  let [col, row] = posts[posts.length - 1];
  while (col !== to[0] || row !== to[1]) {
    const across: Post = [col + Math.sign(to[0] - col), row];
    const down: Post = [col, row + Math.sign(to[1] - row)];
    // Cutting a corner, it goes by whichever post the finger was nearer to.
    [col, row] = row === to[1] || (col !== to[0] && gap(across) <= gap(down)) ? across : down;
    go([col, row]);
  }
}

/** The fences a stroke has under it. */
function idsOf({ first, posts }: Stroke): number[] {
  if (posts.length < 2) return [first];
  return posts.slice(1).map((p, i) => fenceBetween(posts[i], p)).filter((id) => id >= 0);
}

/** Moves a stroke on to where the finger is. */
function draw(s: Stroke, at: Point) {
  if (!s.posts.length) {
    const start = nearestPost(s.from);
    const [a, b] = endsOf(s.first);
    const gap = (p: Point) => Math.hypot(postAt(start).x - p.x, postAt(start).y - p.y);
    const inMiddle = (same(start, a) || same(start, b)) && gap(s.from) > AT_POST;
    // From the middle of a fence to the nearer end of it, that one is part of the line.
    if (inMiddle && gap(at) < gap(s.from) - SURE) s.posts = [same(start, a) ? b : a, start];
    else if (onTo(start, at)) s.posts = [start];
    else return;
  }
  const to = onTo(s.posts[s.posts.length - 1], at);
  if (to) extend(s.posts, to, at);
}

interface Given {
  game: MutableRefObject<Game>;
  particles: MutableRefObject<Particles>;
  /** Whether there are none to begin with, which is what a new field is begun with. */
  begin: boolean;
  onChange(): void;
}

const DUST: Record<KitId, readonly [string, "splat" | "thump" | "pick"]> = { pond: ["#cfe8f2", "splat"], mud: ["#835a39", "splat"], hay: ["#f3d27a", "pick"], gate: ["#e9d9b8", "thump"] };

const NOTHING: FencePen = { ids: [], up: true, at: null, path: null, why: "", bird: null };
const NO_POSTS: FencePen = { ...NOTHING, posts: false };

export function useFences({ game, particles, begin, onChange }: Given) {
  const fit = useFit();
  const [open, setOpen] = useState(begin);
  const on = open && game.current.way === "field" && game.current.phase === "build";
  const pen = useRef<FencePen>(NOTHING);
  const stroke = useRef<Stroke | null>(null);
  const carry = useRef<Carry | null>(null);
  const [tool, setTool] = useState<Tool>("fence");
  const posts = tool === "fence" || tool === "gate";
  const empty = useRef(NOTHING);
  empty.current = posts ? NOTHING : NO_POSTS;

  /** Works out what would come of what is in hand, if that has changed. */
  const think = useCallback(
    (ids: readonly number[], at: Point) => {
      const g = game.current;
      const { current: was } = pen;
      const up = !g.fences.includes(ids[0]);
      const mine = ids.filter((id) => g.fences.includes(id) !== up);
      if (!was.thing && was.up === up && was.ids.join() === mine.join()) return void (was.at = at);
      const { path, open, why, bird, at: spot } = tryFences(g, mine, up);
      if (stroke.current && mine.length !== was.ids.length) sound("tick", 60);
      pen.current = { ids: mine, up, at, path, open, why, bird, spot };
    },
    [game],
  );
  /** The same for anything else: put down at a place, or taken up from where it is if it is to go nowhere. */
  const ponder = useCallback(
    (kind: KitId, had: Laid | null, to: Point | null, at: Point) => {
      const g = game.current;
      const { path, open, why, bird, at: spot, ...rest } = to ? tryThing(g, kind, to, had) : { ...tryWithout(g, had!), thing: had! };
      pen.current = { ids: [], up: !!to, at, path, open, why, bird, spot, thing: rest.thing, posts: kind === "gate" };
    },
    [game],
  );
  const letGo = useCallback(() => {
    stroke.current = null;
    carry.current = null;
    pen.current = empty.current;
  }, []);
  const set = useCallback(
    (to: boolean) => {
      letGo();
      setOpen(to);
      setTool("fence");
    },
    [letGo],
  );

  // A round puts an end to it, or it would still be on when that was over and somebody wanted to tap a bird.
  const building = game.current.phase === "build";
  useEffect(() => {
    if (!building) set(false);
  }, [building, set]);

  const placeOf = (e: PointerEvent): Point => toStage(fit.current, e.clientX, e.clientY);
  const inside = ({ x, y }: Point) => x > 0 && x < WIDTH && y > 0 && y < HEIGHT + 30;

  /** It was said over the finger, but a tap is over before anybody can read it, so what is wrong stays up for a moment. */
  const refuse = ({ why, at, bird, spot }: FencePen) => {
    sound("tick");
    const said = { ...empty.current, why, at, bird, spot };
    pen.current = said;
    window.setTimeout(() => {
      if (pen.current === said) pen.current = empty.current;
    }, SAID_FOR);
    onChange();
  };

  /** Where what a finger has hold of would go. It is only lifted clear of a finger that is on the move. */
  const under = ({ kind, moved }: Carry, e: PointerEvent, at: Point): Point => (kind === "hay" && moved && e.pointerType !== "mouse" ? { x: at.x, y: at.y - LIFT } : at);

  const onCarry = {
    onPointerMove(e: PointerEvent) {
      const c = carry.current;
      if (!c || c.id !== e.pointerId) return;
      c.moved ||= Math.hypot(e.clientX - c.x, e.clientY - c.y) > DRAG;
      if (!c.moved) return;
      const at = placeOf(e);
      if (inside(at)) ponder(c.kind, c.had, under(c, e, at), at);
      else pen.current = empty.current;
    },
    onPointerUp(e: PointerEvent) {
      const c = carry.current;
      if (!c || c.id !== e.pointerId) return;
      const was = pen.current;
      letGo();
      // Never got as far as the yard, or has been taken off it again.
      if (!was.thing || !was.at) return;
      const g = game.current;
      const { thing } = was;
      const [dust, noise] = DUST[c.kind];
      if (!(was.up ? putThing(g, c.kind, thing, c.had) : takeUp(g, thing))) return refuse(was);
      sound(was.up ? noise : "pick");
      for (const off of [-24, 0, 24]) particles.current.dust(thing.x + off, thing.y + 4, dust, 4);
      onChange();
    },
    onPointerCancel: letGo,
  };

  /** A card in the tray, which can be tapped or dragged straight out. */
  const onTile = (kind: Tool) => ({
    ...onCarry,
    onPointerDown(e: PointerEvent) {
      unlockAudio();
      if (e.button === 2) return;
      letGo();
      sound("tap");
      setTool(kind);
      pen.current = kind === "fence" ? NOTHING : NO_POSTS;
      if (kind === "fence" || !thingsLeft(game.current)) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      carry.current = { id: e.pointerId, kind, had: null, x: e.clientX, y: e.clientY, moved: false };
    },
  });

  const onYard = {
    onPointerDown(e: PointerEvent) {
      unlockAudio();
      if (e.button === 2 || stroke.current || carry.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const at = placeOf(e);
      const had = thingAt(game.current, at, tool === "fence");
      if (had || tool !== "fence") {
        const kind = had?.kind ?? (tool as KitId);
        // Whatever is taken up is in hand again, to be put back if that was a slip.
        if (had) setTool(kind);
        carry.current = { id: e.pointerId, kind, had, x: e.clientX, y: e.clientY, moved: !had };
        return ponder(kind, had, had ? null : at, at);
      }
      const first = nearestFence(at);
      stroke.current = { id: e.pointerId, first, from: at, posts: [] };
      pen.current = NOTHING;
      think([first], at);
    },
    onPointerMove(e: PointerEvent) {
      const at = placeOf(e);
      const s = stroke.current;
      if (carry.current) return onCarry.onPointerMove(e);
      if (!s) {
        if (e.pointerType !== "mouse") return;
        const had = thingAt(game.current, at, tool === "fence");
        if (had) ponder(had.kind, had, null, at);
        else if (tool === "fence") think([nearestFence(at)], at);
        else ponder(tool, null, at, at);
        return;
      }
      if (s.id !== e.pointerId) return;
      // Off the yard is the way to think better of it.
      if (!inside(at)) return void (pen.current = NOTHING);
      draw(s, at);
      const ids = idsOf(s);
      if (ids.length) think(ids, at);
      else pen.current = NOTHING;
    },
    onPointerUp(e: PointerEvent) {
      if (carry.current) return onCarry.onPointerUp(e);
      if (stroke.current?.id !== e.pointerId) return;
      const was = pen.current;
      const { ids, up, at } = was;
      letGo();
      if (!ids.length || !at) return;
      const g = game.current;
      if (!setFences(g, ids, up)) return refuse(was);
      sound(up ? "thump" : "pick");
      for (const id of ids) {
        const [a, b] = endsOf(id).map(postAt);
        for (const t of [0.2, 0.5, 0.8]) particles.current.dust(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, "#e9d9b8", 3);
      }
      onChange();
    },
    onPointerCancel: letGo,
    onPointerLeave() {
      if (!stroke.current && !carry.current) pen.current = empty.current;
    },
    onContextMenu(e: MouseEvent) {
      e.preventDefault();
      letGo();
    },
  };

  return { on, set, pen, tool, onYard, onTile };
}

/** Two pales and the rails between them. */
export const Hurdle = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
    <path d="M-11 -4.5 H11 M-11 4 H11" stroke="#8a5a35" strokeWidth="3.4" />
    {[-7, 0, 7].map((x) => (
      <path key={x} d={`M${x - 2.6} 10 V-6.5 L${x} -10 L${x + 2.6} -6.5 V10 Z`} fill="#fff6e3" stroke="#5a3421" strokeWidth="1.1" strokeLinejoin="round" />
    ))}
  </svg>
);

/** Beside the counters, between rounds: how much there is to put down. What it is, the tray says. */
export function FenceButton({ g, on, onTurn }: { g: Game; on: boolean; onTurn(on: boolean): void }) {
  if (g.way !== "field" || g.phase !== "build") return null;
  const left = fencesLeft(g) + thingsLeft(g);
  return (
    <button className={`brazier-btn fence-btn${on ? " held" : left ? "" : " none"}`} onClick={() => onTurn(!on)} aria-pressed={on} aria-label={on ? "Done with the field" : `Lay out the field: ${left} to put down`}>
      <Hurdle size={34} />
      <b>{left}</b>
    </button>
  );
}
