import type { Bird } from "./types";

// How quick a bird is on her feet, apart from what she has been taught: quicker for each star she has earned by seeing
// raiders off, and slower while she has an egg to keep warm. Neither is anything but her pace, so how far she reaches,
// which is what the yard shows before anybody is bought or upgraded, is the same with or without.

/** Raiders seen off for the first star, the second and the third. Those who see nobody off do their work another way, and are as good at it on the first day. */
export const STARS: readonly number[] = [50, 100, 170];
/** How much quicker each star makes her. */
export const PRACTICE = 0.05;
/** The share of her pace a bird keeps with an egg under her. */
export const SITTING = 0.5;

/** How many stars a bird has. It is never written down, as `tally` is. */
export const starsOf = ({ tally }: Pick<Bird, "tally">): number => STARS.filter((n) => tally >= n).length;

/** What both do to her numbers. Asked by `restat`. */
export function handStats(b: Bird) {
  b.s.stars = starsOf(b);
  const pace = (1 + PRACTICE * b.s.stars) * (b.sits > 0 ? SITTING : 1);
  b.s.rate *= pace;
  b.s.every /= pace;
}

/** Whether anybody has earned a star since her numbers were last worked out. */
export const isPromoted = (birds: readonly Bird[]): boolean => birds.some((b) => starsOf(b) !== b.s.stars);
