import { useCallback, useEffect, useRef, useState, type MouseEvent, type MutableRefObject, type PointerEvent } from "react";
import type { Game, Point } from "../game/types";
import { fencesLeft, setFences, tryFences } from "../game/fencing";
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

/** How much nearer the next post has to be before the finger counts as having got to it, or it would flicker halfway. */
const SURE = 14;
/** Begun this near a post, a line begins at that post, and not at the other end of the fence that is under the finger. */
const AT_POST = 30;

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

const NOTHING: FencePen = { ids: [], up: true, at: null, path: null, why: "", bird: null };

export function useFences({ game, particles, begin, onChange }: Given) {
  const fit = useFit();
  const [open, setOpen] = useState(begin);
  const on = open && game.current.way === "field" && game.current.phase === "build";
  const pen = useRef<FencePen>(NOTHING);
  const stroke = useRef<Stroke | null>(null);

  /** Works out what would come of what is in hand, if that has changed. */
  const think = useCallback(
    (ids: readonly number[], at: Point) => {
      const g = game.current;
      const { current: was } = pen;
      const up = !g.fences.includes(ids[0]);
      const mine = ids.filter((id) => g.fences.includes(id) !== up);
      if (was.up === up && was.ids.join() === mine.join()) return void (was.at = at);
      const { path, why, bird } = tryFences(g, mine, up);
      if (stroke.current && mine.length !== was.ids.length) sound("tick", 60);
      pen.current = { ids: mine, up, at, path, why, bird };
    },
    [game],
  );
  const letGo = useCallback(() => {
    stroke.current = null;
    pen.current = NOTHING;
  }, []);
  const set = useCallback(
    (to: boolean) => {
      letGo();
      setOpen(to);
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

  const onYard = {
    onPointerDown(e: PointerEvent) {
      unlockAudio();
      if (e.button === 2 || stroke.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const at = placeOf(e);
      const first = nearestFence(at);
      stroke.current = { id: e.pointerId, first, from: at, posts: [] };
      pen.current = NOTHING;
      think([first], at);
    },
    onPointerMove(e: PointerEvent) {
      const at = placeOf(e);
      const s = stroke.current;
      if (!s) {
        if (e.pointerType === "mouse") think([nearestFence(at)], at);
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
      if (stroke.current?.id !== e.pointerId) return;
      const { ids, up, why, at, bird } = pen.current;
      letGo();
      if (!ids.length || !at) return;
      const g = game.current;
      if (!setFences(g, ids, up)) {
        sound("tick");
        // It was said over the finger, but a tap is over before anybody can read it.
        const said = { ...NOTHING, why, at, bird };
        pen.current = said;
        window.setTimeout(() => {
          if (pen.current === said) pen.current = NOTHING;
        }, SAID_FOR);
        return onChange();
      }
      sound(up ? "thump" : "pick");
      for (const id of ids) {
        const [a, b] = endsOf(id).map(postAt);
        for (const t of [0.2, 0.5, 0.8]) particles.current.dust(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, "#e9d9b8", 3);
      }
      onChange();
    },
    onPointerCancel: letGo,
    onPointerLeave() {
      if (!stroke.current) pen.current = NOTHING;
    },
    onContextMenu(e: MouseEvent) {
      e.preventDefault();
      letGo();
    },
  };

  return { on, set, pen, onYard };
}

/** Two pales and the rails between them. */
const Hurdle = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
    <path d="M-11 -4.5 H11 M-11 4 H11" stroke="#8a5a35" strokeWidth="3.4" />
    {[-7, 0, 7].map((x) => (
      <path key={x} d={`M${x - 2.6} 10 V-6.5 L${x} -10 L${x + 2.6} -6.5 V10 Z`} fill="#fff6e3" stroke="#5a3421" strokeWidth="1.1" strokeLinejoin="round" />
    ))}
  </svg>
);

/** Beside the counters, between rounds: how many fences there are to put up. */
export function FenceButton({ g, on, onTurn }: { g: Game; on: boolean; onTurn(on: boolean): void }) {
  if (g.way !== "field" || g.phase !== "build") return null;
  const left = fencesLeft(g);
  return (
    <button className={`brazier-btn fence-btn${on ? " held" : left ? "" : " none"}`} onClick={() => onTurn(!on)} aria-pressed={on} aria-label={on ? `Done with the fences. ${left} left` : `Fences: ${left} to put up`}>
      <Hurdle size={34} />
      <b>{left}</b>
      {on && <i>Done</i>}
    </button>
  );
}
