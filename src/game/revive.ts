import type { Bird, Coming, Game, Raider, Stats } from "./types";
import { mendChick } from "./chick";
import { mendDare } from "./dares";
import { lay } from "./fencing";
import { PLAIN } from "./flock";
import { NEW_BIRD, NEW_RAIDER, newGame } from "./fresh";
import { isRule } from "./honours";
import { mendMarket, openMarket } from "./market";
import { findHimRoom } from "./moving";
import { restat } from "./restat";
import { mendSeason } from "./season";
import { mendRival } from "./swap";
import { mendTrophy } from "./trophies";
import { mendTeam } from "./team";

const fill = <T,>(blank: Partial<T>, had: T): T => ({ ...blank, ...had });

/** A bird that was written down. One under a raccoon's arm is as much a bird as the rest, and so is one on another's back. */
const wake = (b: Bird): Bird => {
  const up = fill<Bird>(NEW_BIRD, b);
  if (up.rider) up.rider = wake(up.rider);
  return up;
};

/** A game that was written down, perhaps by an older version, with whatever has been added to games since filled in. */
export function revive(kept: Game): Game {
  // What yard an open field is hangs on its fences, and not on what it was called at the time.
  if (kept.way === "field") kept = lay(kept);
  const g: Game = { ...newGame(kept.map), ...kept, events: [] };
  // Nobody was keeping count for the medals in an old game, so it cannot say it never lost an egg.
  g.watched = kept.watched === true;
  // Before there was a golden egg the first to get in would have had it, so there is one only if nobody ever has.
  g.golden = kept.golden ?? (g.watched && !g.eggsLost && g.eggs > 0);
  g.rules = (kept.rules ?? []).filter(isRule);
  const round = g.round + 1;
  g.queue = (kept.queue ?? []).map((c) => fill<Coming>({ round, lane: 0 }, c));
  g.raiders = kept.raiders.map((r) => fill<Raider>({ ...NEW_RAIDER, round }, r));
  for (const r of g.raiders) if (r.bird) r.bird = wake(r.bird);
  g.towers = kept.towers.map(wake);
  g.rival = mendRival(kept);
  mendChick(g);
  g.season = mendSeason(kept.season, g.map);
  g.guest = g.season && kept.guest ? wake(kept.guest) : null;
  g.shots = (kept.shots ?? []).map((shot) => ({ ...shot, s: fill<Stats>(PLAIN, shot.s) }));
  g.pumpkins = (kept.pumpkins ?? []).map((p) => ({ ...p, s: fill<Stats>(PLAIN, p.s) }));
  if (kept.scarecrow === undefined) findHimRoom(g);
  mendMarket(g);
  mendDare(g);
  mendTrophy(g);
  mendTeam(g);
  restat(g);
  openMarket(g);
  g.events = [];
  return g;
}
