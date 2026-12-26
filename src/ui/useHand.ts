import { useCallback, useEffect, useRef, useState, type MouseEvent, type MutableRefObject, type PointerEvent as ReactPointerEvent } from "react";
import type { Game, Point } from "../game/types";
import { canMove, move, place } from "../game/birds";
import { canLight, putBrazier } from "../game/braziers";
import { FLOCK } from "../game/flock";
import { liftOf } from "../game/ground";
import { canBuy } from "../game/market";
import { dogOf, isReady, mostWanted, sendDog } from "../game/dog";
import { GUEST, settle } from "../game/season";
import { canMoveHim, moveHim } from "../game/moving";
import { birdOf } from "../game/state";
import { HEIGHT, WIDTH } from "../game/yards";
import { unlockAudio } from "../audio/sounds";
import type { Particles } from "../render/particles";
import { isRightOn, raiderAt } from "../render/picked";
import { seatOn } from "../render/rider";
import { HIM, isOnHim } from "../render/scarecrow";
import { brazierAt } from "../render/winter";
import { DOG } from "./Bramble";
import { FIRE, type Held } from "./Brazier";
import { sound } from "./noises";
import { STRAWMAN } from "./Scarecrow";
import { toStage, useFit } from "./stage";
import { useLatest } from "./useLatest";

/** How far above a finger a bird is held, so that she can be seen. */
const LIFT = 46;
/** How far a pointer goes before it is a drag and not a tap. */
const DRAG = 12;

/** A pointer that went down on a card, or on the yard while a bird is being put down. */
interface Press {
  id: number;
  x: number;
  y: number;
  /** Far enough to be a drag and not a tap. */
  moved: boolean;
  card: boolean;
  /** It went down on the scarecrow, who comes along if it turns into a drag. */
  him?: boolean;
}

/** Whether a press has turned into a drag by now. */
const isDrag = (p: Press, e: { clientX: number; clientY: number }): boolean => (p.moved ||= Math.hypot(e.clientX - p.x, e.clientY - p.y) > DRAG);

/** How many ticks behind a raider a finger is by the time it comes down, at the ordinary speed. */
const LATE = 9;

/** How far outside a bird a tap can be and still be hers, when it is only near a raider and not on it. */
const BESIDE = 12;

/** The nearest bird to a place on the yard, `spare` outside her or less. Nobody is 0. */
export function birdAt(g: Game, at: Point, spare: number = 0): number {
  let found = 0;
  let best = Infinity;
  for (const b of g.towers) {
    // One on a bale stands higher, and the bale counts as part of her.
    const lift = liftOf(g.map, b);
    // One who is out can be tapped where she is, or where she lives.
    for (const [x, y, up] of [[b.x, b.y, lift], ...(b.out ? [[b.out.x, b.out.y, b.out.z]] : [])]) {
      if (Math.abs(at.x - x) > 26 + spare || at.y < y - up - 60 - spare || at.y > y + 16 + spare) continue;
      const dist = Math.hypot(at.x - x, at.y - (y - up - 20));
      if (dist < best) {
        best = dist;
        found = b.id;
      }
    }
    if (!b.rider) continue;
    const seat = seatOn(g, b);
    const dist = Math.hypot(at.x - seat.x, at.y - (seat.y - 10));
    if (dist < 18 + spare && dist < best) {
      best = dist;
      found = b.rider.id;
    }
  }
  return found;
}

/** Who is at a place on the yard: a bird, or a brazier or the scarecrow, or a raider if there is none of them. Nobody is 0. */
function whoIsAt(g: Game, at: Point, speed: number): number {
  const here = birdAt(g, at) || brazierAt(g, at.x, at.y)?.id || (isOnHim(g, at) && HIM);
  if (here) return here;
  const r = raiderAt(g, at, LATE * speed);
  if (!r) return 0;
  return (!isRightOn(g, r, at) && birdAt(g, at, BESIDE)) || r.id;
}

interface Given {
  game: MutableRefObject<Game>;
  particles: MutableRefObject<Particles>;
  /** How many times faster than usual it is all going, which is 0 while the yard is stopped. */
  speed: number;
  /** Something has been taken in hand. */
  onHold(): void;
  /** The yard has been tapped with nothing in hand, on whoever has this number, or on nobody. */
  onTap(id: number): void;
  onChange(): void;
}

/** What is in hand on its way to the yard, and the pointer that has it. A card can be tapped, to carry the bird to a second tap, or dragged straight out. */
export function useHand(given: Given) {
  const { game, particles } = given;
  const fit = useFit();
  const [placing, setPlacing] = useState<Held | typeof DOG | null>(null);
  // The bird the one in hand is, if she has been picked up off the bank of the river, or has come along from the yard before, and not bought.
  const [moving, setMoving] = useState(0);
  const now = useLatest({ ...given, placing, moving });
  // Where the bird in hand is, on the yard, and whether that is over it.
  const pointer = useRef({ x: 0, y: 0, show: false });
  const press = useRef<Press | null>(null);

  const hold = useCallback(
    (kind: Held | typeof DOG | null, moving: number = 0) => {
      setPlacing(kind);
      setMoving(moving);
      pointer.current.show = false;
      if (kind) now.current.onHold();
    },
    [now],
  );

  /** Puts down what is in hand where the pointer is, if it can go there. */
  const putDown = useCallback(() => {
    const { placing: kind, moving, onChange } = now.current;
    const g = game.current;
    const { x, y } = pointer.current;
    if (!kind) return;
    const moved = birdOf(g, moving);
    let more = false;
    if (kind === DOG) {
      // A tap on the grass, a long way from the path, is to think better of it.
      sound(sendDog(g, { x, y }) ? "look" : "tick");
    } else if (kind === FIRE) {
      if (!putBrazier(g, x, y)) return sound("tick");
      sound("thump");
      particles.current.dust(x, y, "#dfeaf2", 9);
    } else if (kind === STRAWMAN) {
      if (!moveHim(g, x, y)) return sound("tick");
      sound("pick");
      particles.current.dust(x, y, "#e9d9b8", 7);
    } else if (moved) {
      if (!move(g, moved.id, x, y)) return sound("tick");
      sound("pick");
      particles.current.dust(moved.x, moved.y, "#e9d9b8", 7);
    } else {
      const bird = moving === GUEST ? settle(g, x, y) : place(g, kind, x, y);
      if (!bird) return sound("tick");
      const wet = FLOCK[kind].ground === "water";
      sound(wet ? "splat" : "pick");
      particles.current.dust(bird.x, bird.y, wet ? "#cfe8f2" : "#e9d9b8", 7);
      // The ones who only do one thing are often wanted again.
      more = !!FLOCK[kind].once && !moving && canBuy(g, kind);
    }
    if (!more) hold(null);
    onChange();
  }, [game, particles, now, hold]);

  const aimAt = useCallback(
    (x: number, y: number, lift: boolean) => {
      const at = toStage(fit.current, x, y);
      pointer.current = { x: at.x, y: at.y - (lift ? LIFT : 0), show: at.x >= 0 && at.x <= WIDTH && at.y >= 0 && at.y <= HEIGHT };
    },
    [fit],
  );

  const pressCard = useCallback(
    (kind: Held, e: ReactPointerEvent) => {
      unlockAudio();
      const g = game.current;
      if (now.current.moving || now.current.placing === STRAWMAN || kind === STRAWMAN) return hold(null);
      if (!(kind === FIRE ? canLight(g) : canBuy(g, kind))) return sound("tick");
      // The other player has somebody halfway to the yard, under a finger of their own.
      if (g.team && press.current?.moved && press.current.id !== e.pointerId) return sound("tick");
      if (now.current.placing === kind) return hold(null);
      sound("tap");
      hold(kind);
      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, card: true };
    },
    [game, now, hold],
  );

  // A bird dragged off her card is followed wherever the pointer goes.
  useEffect(() => {
    const mine = (e: PointerEvent) => (press.current?.card && press.current.id === e.pointerId ? press.current : null);
    const onMove = (e: PointerEvent) => {
      const p = mine(e);
      if (!p || !isDrag(p, e)) return;
      if (p.him && now.current.placing !== STRAWMAN) {
        // A round may have begun since he was picked up.
        if (canMoveHim(game.current)) hold(STRAWMAN);
        else return void (press.current = null);
      }
      aimAt(e.clientX, e.clientY, e.pointerType !== "mouse");
    };
    const onUp = (e: PointerEvent) => {
      const p = mine(e);
      if (!p) return;
      press.current = null;
      if (p.moved && pointer.current.show && !(p.him && e.type === "pointercancel")) putDown();
      // Dropped where he cannot go, or not dropped at all, he is back where he was.
      if (p.moved && p.him) hold(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [aimAt, putDown, hold, now, game]);

  /** Picks a bird up off the bank, to put her down somewhere dry. */
  const pickUp = (id: number) => {
    const b = birdOf(game.current, id);
    if (!b || !canMove(game.current, b)) return;
    sound("tap");
    hold(b.kind, id);
  };
  /** Takes the bird who has come along in hand, from her button: a tap or a drag, like a card. */
  const pressGuest = (e: ReactPointerEvent) => {
    const { guest } = game.current;
    unlockAudio();
    if (!guest) return;
    sound("tap");
    hold(guest.kind, GUEST);
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, card: true };
  };
  /** Takes the sheepdog in hand, by a tap or a drag, or lets her lie down again. In the quiet, or while she is out of breath, she only gets patted. */
  const pressDog = (e: ReactPointerEvent) => {
    const g = game.current;
    const dog = dogOf(g);
    unlockAudio();
    if (!dog) return;
    if (placing === DOG) return hold(null);
    sound(isReady(g) ? "tap" : "tick");
    if (!isReady(g)) return particles.current.hearts(dog.x + 16, dog.y - 34, 1, 8);
    hold(DOG);
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, card: true };
  };
  /** Her key: once to have her look at whoever wants herding most, and again to send her there. */
  const callDog = () => {
    const g = game.current;
    if (placing === DOG) return pointer.current.show ? putDown() : hold(null);
    if (!isReady(g)) return sound("tick");
    sound("tap");
    hold(DOG);
    const r = mostWanted(g);
    if (r) pointer.current = { x: r.x, y: r.y - 12, show: true };
  };
  // One off the bank has to be put down before anybody comes.
  const quiet = game.current.phase === "build";
  useEffect(() => {
    if (((moving && moving !== GUEST) || placing === STRAWMAN) && !quiet) hold(null);
    // And there is nobody to send her after once they have all gone.
    if (placing === DOG && quiet) hold(null);
  }, [moving, placing, quiet, hold]);

  /** What the yard itself listens for. */
  const onYard = {
    onPointerDown(e: ReactPointerEvent) {
      unlockAudio();
      if (e.button === 2) return;
      if (!placing) {
        const who = whoIsAt(game.current, toStage(fit.current, e.clientX, e.clientY), given.speed);
        if (who === HIM && canMoveHim(game.current)) press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, card: true, him: true };
        return given.onTap(who);
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, card: false };
      aimAt(e.clientX, e.clientY, false);
    },
    onPointerMove(e: ReactPointerEvent) {
      if (!placing) return;
      const p = press.current;
      if (p && !p.card && p.id === e.pointerId) aimAt(e.clientX, e.clientY, isDrag(p, e) && e.pointerType !== "mouse");
      else if (!p && e.pointerType === "mouse") aimAt(e.clientX, e.clientY, false);
    },
    onPointerUp(e: ReactPointerEvent) {
      const p = press.current;
      if (!p || p.card || p.id !== e.pointerId) return;
      press.current = null;
      if (placing) putDown();
    },
    onPointerCancel() {
      if (!press.current?.card) press.current = null;
    },
    onPointerLeave(e: ReactPointerEvent) {
      if (e.pointerType === "mouse" && !press.current) pointer.current.show = false;
    },
    onContextMenu(e: MouseEvent) {
      e.preventDefault();
      hold(null);
    },
  };

  // Sending the dog somewhere is not putting anything down, for whoever asks.
  return { placing: placing === DOG ? null : placing, sending: placing === DOG, moving, pointer, hold, pickUp, pressCard, pressGuest, pressDog, callDog, onYard };
}
