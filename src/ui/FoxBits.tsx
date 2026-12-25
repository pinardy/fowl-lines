import type { FlockId, RaiderId } from "../game/types";
import { FLOCK } from "../game/flock";
import { missesOf, nameOf, starsFor } from "../game/fox";
import { Egg } from "./Icons";
import { BirdPicture, RaiderPicture } from "./Pictures";

// The small things "Be the fox" is made of: its money, its stars, the pictures of what a fox can do, and what is said about a bird.

/** A silver button: what raiders are paid in. */
export function Shiny({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
      <circle r="10.5" fill="#6f8796" />
      <circle r="9.3" fill="#d3e0e6" />
      <circle r="6.4" fill="#aebfc9" />
      <g fill="#4d6270">
        {[-2.1, 2.1].map((x) => [-2.1, 2.1].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.25" />))}
      </g>
      <path d="M-6.4 -5.4 A8.4 8.4 0 0 1 -1 -8.2" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

const STAR = "M0 -10 L2.9 -3.6 L9.8 -2.9 L4.6 1.7 L6.1 8.5 L0 5 L-6.1 8.5 L-4.6 1.7 L-9.8 -2.9 L-2.9 -3.6 Z";
/** Three stars, with as many of them lit as there are. */
export function Stars({ lit, size }: { lit: number; size: number }) {
  return (
    <span className="fox-stars" role="img" aria-label={`${lit} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <svg key={i} className={i < lit ? "lit" : ""} width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
          <path d={STAR} />
        </svg>
      ))}
    </span>
  );
}

/** A fox with his head back, giving it all he has got. */
export const HowlPicture = () => (
  <svg viewBox="0 0 120 100" aria-hidden="true">
    <g fill="none" stroke="#fff6e3" strokeWidth="5" strokeLinecap="round">
      <path d="M88 26 Q94 17 90 8" />
      <path d="M100 32 Q110 18 104 4" />
    </g>
    <path d="M20 96 Q20 58 46 52 L74 60 Q82 78 78 96 Z" fill="#e2742f" />
    <path d="M56 96 Q54 70 66 62 L76 66 Q82 80 78 96 Z" fill="#fff6e3" />
    <path d="M34 60 L18 36 L44 40 Z" fill="#3f2316" />
    <path d="M40 58 L30 26 L54 40 Z" fill="#e2742f" />
    <path d="M36 62 Q34 42 54 38 L84 18 Q90 18 88 25 L72 60 Q56 76 36 62 Z" fill="#e2742f" />
    <path d="M58 50 L84 18 Q90 18 88 25 L74 56 Q66 62 58 50 Z" fill="#fff6e3" />
    <path d="M72 58 L92 40 L80 64 Z" fill="#fff6e3" />
    <path d="M70 56 L87 28 L91 40 Z" fill="#7d2a22" />
    <circle cx="86" cy="20" r="4.2" fill="#2b1a12" />
    <path d="M50 48 Q55 42 60 45" fill="none" stroke="#2b1a12" strokeWidth="3.6" strokeLinecap="round" />
  </svg>
);

/** The same fox up on his toes with his paws in the air, seen from the front. */
export const BooPicture = () => (
  <svg viewBox="0 0 120 100" aria-hidden="true">
    <g stroke="#e2742f" strokeWidth="13" strokeLinecap="round">
      <path d="M36 92 L18 62 M84 92 L102 62" />
    </g>
    <g fill="#3f2316">
      <circle cx="17" cy="58" r="10" />
      <circle cx="103" cy="58" r="10" />
    </g>
    <g stroke="#fff6e3" strokeWidth="3.4" strokeLinecap="round">
      <path d="M10 51 L7 44 M17 48 V40 M24 51 L27 44 M96 51 L93 44 M103 48 V40 M110 51 L113 44" />
    </g>
    <path d="M32 40 L27 6 L54 24 Z M88 40 L93 6 L66 24 Z" fill="#e2742f" />
    <path d="M36 30 L33 15 L46 24 Z M84 30 L87 15 L74 24 Z" fill="#3f2316" />
    <path d="M28 46 Q30 20 60 20 Q90 20 92 46 Q92 68 60 92 Q28 68 28 46 Z" fill="#e2742f" />
    <path d="M29 52 Q46 48 60 60 Q74 48 91 52 Q88 70 60 92 Q32 70 29 52 Z" fill="#fff6e3" />
    <circle cx="46" cy="44" r="6.5" fill="#fff6e3" />
    <circle cx="74" cy="44" r="6.5" fill="#fff6e3" />
    <circle cx="47" cy="45" r="3.4" fill="#2b1a12" />
    <circle cx="73" cy="45" r="3.4" fill="#2b1a12" />
    <path d="M36 34 L50 38 M84 34 L70 38" stroke="#7d3514" strokeWidth="4" strokeLinecap="round" />
    <ellipse cx="60" cy="61" rx="5.4" ry="4.2" fill="#2b1a12" />
    <path d="M46 69 Q60 74 74 69 Q71 85 60 85 Q49 85 46 69 Z" fill="#7d2a22" />
    <path d="M50 70 L53 76 L56 71 Z M64 71 L67 76 L70 70 Z" fill="#fff6e3" />
  </svg>
);

/** A gap in the line. */
export const WaitPicture = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
    <path d="M-7 -10 H7 M-7 10 H7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M-5 -9 V-6 Q-5 -3 0 0 Q-5 3 -5 6 V9 H5 V6 Q5 3 0 0 Q5 -3 5 -6 V-9 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    <path d="M-3 -5 H3 L0 -1.6 Z M-3.6 8 Q0 2.6 3.6 8 Z" fill="currentColor" />
  </svg>
);

/** One short line about each of the pack, from their side of the hedge. */
export const SAYS: Partial<Record<RaiderId, string>> = {
  fox: "Cheap, and plenty of them",
  weasel: "Very quick",
  bucket: "Eggs bounce off the bucket",
  magpie: "Flies over boots and honey",
  mole: "Only a lantern or a crow finds it",
  skunk: "Birds near it throw slower",
  hawk: "Flies, and takes 2 eggs",
  badger: "Slow and tough. Takes 3 eggs",
  raccoon: "Carries off a bird",
  sow: "Tough, and bursts into piglets",
  ratking: "Gets the others up again",
  wolf: "Tough and quick. Takes 4 eggs",
};

/** What there is to know about a bird, for whoever has to get by her: who she is no good against. */
export function Foe({ kind }: { kind: FlockId }) {
  const misses = missesOf(kind);
  return (
    <div className="fox-note foe" role="status" aria-label={`${FLOCK[kind].name}. Gets past: ${misses.map(nameOf).join(", ")}`}>
      <BirdPicture kind={kind} w={56} h={56} />
      <b>{FLOCK[kind].name}</b>
      <span>Weak against</span>
      {misses.map((id) => (
        <RaiderPicture key={id} kind={id} w={64} h={48} />
      ))}
    </div>
  );
}

/** Eggs, and what they are worth in stars. */
export const Haul = ({ map, eggs, size }: { map: number; eggs: number; size: number }) => (
  <>
    <Egg size={size} />
    <b>{eggs}</b>
    <Stars lit={starsFor(map, eggs)} size={size} />
  </>
);
