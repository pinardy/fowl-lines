import type { FlockId, Game, RaiderId, Season } from "./types";
import { FLOCK } from "./flock";
import { legRounds, lastRound, ownRound } from "./legs";
import { latestRound } from "./overlap";
import { RAIDERS, RAIDER_ORDER } from "./raiders";
import { kindsIn } from "./rounds";
import { boutNow, isRush, LINE_UP, saysOf } from "./rush";
import { YARDS, isField } from "./yards";
import { DISGUISE, disguisedIn } from "./disguise";

// The warnings before a new kind of raider turns up, and who to bring for it.

interface Advice {
  text: string;
  /** Any one of these will do. */
  bring: FlockId[];
  /** How many rounds before it comes to say so. */
  ahead: number;
  /** Worth holding the next round for, if nobody who can deal with it is there. */
  grave?: boolean;
}

const ADVICE: Partial<Record<RaiderId, Advice>> = {
  weasel: { text: "Runs almost twice as fast as a fox.", bring: [], ahead: 0 },
  bucket: {
    text: "Eggs only hit the bucket until it falls off. Quills go straight through it, and boots knock it off.",
    bring: ["ziggy", "duke", "pepper"],
    ahead: 1,
  },
  magpie: { text: "Flies fast, too high for boots. Dot's clods do 4 times the damage.", bring: ["dot"], ahead: 1 },
  stoat: {
    text: "Takes an egg, then runs back up the path with it. See it off before it gets away and you get the egg back. Tom and Mabel hold it up both ways.",
    bring: ["tom", "goose", "clover"],
    ahead: 1,
  },
  mole: {
    text: "Tunnels underground, where your chickens can't aim at it. Dot's lantern or Rusty's crow brings it into view, if the path is in their range.",
    bring: ["dot", "rusty"],
    ahead: 2,
    grave: true,
  },
  hawk: {
    text: "Flies, and is tougher than a magpie. Dot's clods do 4 times the damage, and Rusty's crow brings it down to the ground.",
    bring: ["dot", "owl", "rusty"],
    ahead: 1,
  },
  badger: { text: "Slow, but has 7 times the health of a fox. Hold it with honey or Mabel, and hit it hard.", bring: ["duke", "goose", "clover"], ahead: 1 },
  skunk: {
    text: "Chickens near it throw 40% slower. See it off from further away than the smell reaches.",
    bring: ["ziggy", "puddles", "duke"],
    ahead: 1,
  },
  raccoon: {
    text: "Runs off with a chicken from beside the path. See him off before he gets away to get her back.",
    bring: ["tom", "goose", "clover"],
    ahead: 1,
  },
  wolf: { text: "Tougher than a badger and faster than a fox.", bring: ["ziggy", "duke", "goose"], ahead: 1 },
  sow: {
    text: "Slow, but has 15 times the health of a fox. When she is seen off, 5 quick piglets burst out. Hit the lot of them at once.",
    bring: ["turkey", "duke", "puddles"],
    ahead: 1,
  },
  ratking: {
    text: "Gets up the last 3 raiders seen off near him. Set your best chicken to aim at Strong.",
    bring: ["ziggy", "duke", "rusty"],
    ahead: 1,
  },
  reynard: {
    text: "A boss, who takes 10 eggs if he gets in. He crouches, then runs at 4 times his speed. Honey won't slow the run, but Tom stops him.",
    bring: ["tom", "ziggy", "duke"],
    ahead: 3,
    grave: true,
  },
  bruin: {
    text: "The last boss, and he takes every egg if he gets in. He stuns chickens near him for 4 seconds, so use long range and stand well back.",
    bring: ["ziggy", "duke", "puddles"],
    ahead: 3,
    grave: true,
  },
  burdock: {
    text: "The last boss, and he takes every egg if he gets in. The more he eats, the faster he goes, so let others eat first.",
    bring: ["ziggy", "duke", "puddles"],
    ahead: 3,
    grave: true,
  },
  gale: {
    text: "The last boss, and she takes every egg if she gets in. She flies where the wind is behind her, and walks the rest of the way.",
    bring: ["ziggy", "duke", "rusty"],
    ahead: 3,
    grave: true,
  },
  stoker: {
    text: "The last boss, and he takes every egg. He rides in by rail and jumps off at the middle crossing.",
    bring: ["ziggy", "duke", "puddles"],
    ahead: 3,
    grave: true,
  },
  barnacle: {
    text: "The last boss, and he takes every egg if he gets in. When he is hurt he swims off, and lands on the next beach.",
    bring: ["ziggy", "duke", "puddles"],
    ahead: 3,
    grave: true,
  },
  billhook: {
    text: "The last boss, and he takes every egg if he gets in. He butts the gate the other way as he comes to it, so leave it open to the short way.",
    bring: ["ziggy", "duke", "puddles"],
    ahead: 3,
    grave: true,
  },
  heron: {
    text: "The last boss, and he takes every egg. He wades straight across the pond, and ducks any Puddles near him.",
    bring: ["ziggy", "duke", "henrietta"],
    ahead: 3,
    grave: true,
  },
  moth: {
    text: "The last boss, and she takes every egg. She flies up to put out Dot's lantern. Dot's Flare brings her down.",
    bring: ["ziggy", "dot", "duke"],
    ahead: 3,
    grave: true,
  },
  lynx: {
    text: "The last bosses, one down each path. See one off, and the other speeds up. Wear them both down together.",
    bring: ["ziggy", "duke", "puddles"],
    ahead: 3,
    grave: true,
  },
  queenie: {
    text: "The last boss, and she takes every egg if she gets in. She springs on to the beams, out of reach of boots and honey. A crow brings her down.",
    bring: ["rusty", "ziggy", "puddles"],
    ahead: 3,
    grave: true,
  },
  hedgehog: {
    text: "Curls up when he is hurt, and throws bounce off. Duke's boots, Rusty's crow and blasts tip him over.",
    bring: ["duke", "rusty", "pepper"],
    ahead: 1,
  },
  rook: { text: "Flies off with your corn, and leaves the eggs. See her off in time to get it back.", bring: ["dot", "owl", "ziggy"], ahead: 1 },
  boar: {
    text: "The last boss. He runs at apple trees, and the apples stun chickens near them. Keep clear, or stun him first.",
    bring: ["ziggy", "duke", "rusty"],
    ahead: 3,
    grave: true,
  },
  beaver: {
    text: "The last boss. She dams the river, and the marked bank floods. See her off first, or keep off the bank.",
    bring: ["ziggy", "puddles", "duke"],
    ahead: 3,
    grave: true,
  },
  ferret: { text: "Goes under from hole to hole. Guard the far one.", bring: ["tom", "goose", "clover"], ahead: 1 },
  goat: { text: "Eats a hay bale, unless you see her off in time.", bring: ["duke", "rusty", "goose"], ahead: 1 },
  cuckoo: { text: "Her egg keeps a chicken from throwing. Tap it off.", bring: ["dot", "owl", "ziggy"], ahead: 1 },
  whitewolf: {
    text: "The last boss. He freezes the path behind him, and the others slide in fast. Braziers melt it, and a stun stops his howl.",
    bring: ["ziggy", "duke", "rusty"],
    ahead: 3,
    grave: true,
  },
};

/** Who to bring for a kind of raider. For some, anybody will do. */
export const bringFor = (kind: RaiderId): readonly FlockId[] => ADVICE[kind]?.bring ?? [];

const firsts = new Map<string, Map<RaiderId, number>>();
/** The round each kind of raider is first seen in, in one yard, or in a leg of a season there. */
function firstsIn(map: number, season: Season | null = null): Map<RaiderId, number> {
  const key = `${map}${season ? `:${legRounds(season)}` : ""}`;
  // An open field has the same number again for other fences, and who comes hangs on what is in it.
  let all = isField(map) ? undefined : firsts.get(key);
  if (all) return all;
  firsts.set(key, (all = new Map()));
  for (let round = lastRound({ season }); round >= 1; round--)
    for (const k of kindsIn(map, ownRound({ season }, round))) {
      all.set(k, round);
      // Piglets are not down to come at all. They are first seen when their mother is.
      const { litter } = RAIDERS[k];
      if (litter) all.set(litter.kind, round);
    }
  return all;
}

/** The round a kind of raider is first seen in, in one yard or, with none given, in whichever has it soonest. */
export function firstRound(kind: RaiderId, map?: number): number | undefined {
  if (map !== undefined) return firstsIn(map).get(kind);
  const all = YARDS.map((_, i) => firstsIn(i).get(kind)).filter((round) => round !== undefined);
  return all.length ? Math.min(...all) : undefined;
}

export interface Warning {
  kind: RaiderId;
  round: number;
  /** It comes in the very next round. */
  next: boolean;
  text: string;
  bring: { kind: FlockId; have: boolean }[];
  /** Somebody who can deal with it is in the yard. */
  ready: boolean;
  /** The next round ought to wait. */
  wait: boolean;
  /** It comes dressed as a hen, and that is what the warning is about. */
  hen?: boolean;
}

/** What a warning is remembered by, once it has been put away. */
export const warningKey = (w: Pick<Warning, "kind" | "round" | "hen">): string => `${w.hen ? DISGUISE : w.kind}:${w.round}`;

/** In a boss rush it is only ever about who is next: the boss, and whoever comes along with him that nobody here can do a thing about. */
function rushWarnings(g: Game, read: ReadonlySet<string>): Warning[] {
  const round = boutNow(g);
  const boss = LINE_UP[round - 1];
  return RAIDER_ORDER.filter((kind) => kindsIn(g.map, round).includes(kind) && (kind === boss || (ADVICE[kind]?.grave && !RAIDERS[kind].boss)))
    .map((kind): Warning => {
      const bring = bringFor(kind).map((id) => ({ kind: id, have: g.towers.some((b) => b.kind === id && !FLOCK[id].once) }));
      const ready = bring.some((b) => b.have);
      return { kind, round, next: true, text: kind === boss ? saysOf(round) : ADVICE[kind]!.text, bring, ready, wait: !ready };
    })
    .filter((w) => (w.kind === boss || !w.ready) && !read.has(warningKey(w)))
    .sort((a, b) => Number(b.kind === boss) - Number(a.kind === boss));
}

/** The first raider dressed as a hen there has ever been, in the next round or the one after. */
function henWarning(g: Game, met: readonly string[], read: ReadonlySet<string>): Warning[] {
  const soonest = latestRound(g) + 1;
  if (met.includes(DISGUISE)) return [];
  for (const round of [soonest, soonest + 1]) {
    const dressed = round > lastRound(g) && !g.onward ? null : disguisedIn(g, round);
    if (!dressed) continue;
    const w: Warning = { kind: dressed.kind, round, next: round === soonest, text: "Birds take him for a hen. Tap him to pull his costume off.", bring: [], ready: true, wait: false, hen: true };
    return read.has(warningKey(w)) ? [] : [w];
  }
  return [];
}

/** What to warn about now, given the raiders already met and the warnings already put away. */
export function warnings(g: Game, met: readonly string[], read: ReadonlySet<string>): Warning[] {
  if (isRush(g)) return g.phase === "build" ? rushWarnings(g, read) : [];
  const soonest = latestRound(g) + 1;
  const out: Warning[] = [];
  for (const kind of RAIDER_ORDER) {
    const advice = ADVICE[kind];
    if (!advice) continue;
    let round = soonest;
    while (round <= soonest + advice.ahead && !kindsIn(g.map, ownRound(g, round)).includes(kind)) round++;
    if (round > soonest + advice.ahead || read.has(warningKey({ kind, round }))) continue;
    const bring = advice.bring.map((id) => ({ kind: id, have: g.towers.some((b) => b.kind === id && !FLOCK[id].once) }));
    const ready = !bring.length || bring.some((b) => b.have) || (kind === "bucket" && g.towers.some((b) => b.s.bucket > 1));
    if (round === firstsIn(g.map, g.season).get(kind) ? !advice.bring.length && met.includes(kind) : !(advice.grave && !ready && !RAIDERS[kind].boss && round === soonest))
      continue;
    // A season meets everybody all over again in every yard, so there it is only said if it matters.
    if (g.season && met.includes(kind) && (ready || !advice.grave)) continue;
    out.push({ kind, round, next: round === soonest, text: advice.text, bring, ready, wait: !!advice.grave && !ready && round === soonest });
  }
  out.push(...henWarning(g, met, read));
  return out.sort((a, b) => a.round - b.round);
}
