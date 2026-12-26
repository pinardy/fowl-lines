import type { ReactNode } from "react";
import type { Game } from "../game/types";
import { DuelPicture, DuelScreen, duelLine } from "./Duel";
import { FieldPicture, fieldLine } from "./Field";
import { FoxPicture, FoxScreen, foxLine } from "./Fox";
import { Plates } from "./Medals";
import { PuzzlePicture, PuzzleScreen, puzzleLine, puzzleMark } from "./Puzzles";
import { RushPicture, rushLine } from "./Rush";
import { SeasonPicture, seasonLine } from "./Season";
import { SwapButtons, type Swapping } from "./Swap";
import { PLAYS, type Change, type Play, type Store } from "./store";

// What there is to play besides holding a yard, for the other half of the title. Each has its own file, with its picture and
// a line to say how far it has got. Some are played like any yard, and kept like one (see PLAYS in store.ts). The rest have a
// screen of their own.

export interface WayProps {
  store: Store;
  onStore: Change;
  onQuit(): void;
}

export interface WayDef {
  id: "season" | "puzzle" | "fox" | "field" | "rush" | "duel";
  name: string;
  Picture(): ReactNode;
  /** One short line: how far it has got, or what it is. */
  line(store: Store): string;
  /** What goes in the corner of its picture: that it has been done, or a number, or nothing. */
  mark(store: Store): boolean | number;
  /** Anything else for its card. */
  extra?(store: Store, onSwap: (to: Swapping) => void): ReactNode;
  /** What it is played as, or else what it is played on. */
  play?: Play;
  Screen?(props: WayProps): ReactNode;
}

/** The one there is to go on with, if there is one. */
export const goingOn = ({ play }: WayDef, store: Store): Game | null => (play ? store[play.slot] : null);

export const WAYS: readonly WayDef[] = [
  {
    id: "season",
    name: "The long season",
    Picture: SeasonPicture,
    line: seasonLine,
    mark: ({ season }) => season.won || season.best,
    extra: ({ season }) => season.ruled.length > 0 && <Plates rules={season.ruled} says="Won with" />,
    play: PLAYS.season,
  },
  { id: "puzzle", name: "Puzzles", Picture: PuzzlePicture, line: puzzleLine, mark: puzzleMark, Screen: PuzzleScreen },
  { id: "fox", name: "Be the fox", Picture: FoxPicture, line: foxLine, mark: ({ stolen }) => stolen.filter((n) => n > 0).length, Screen: FoxScreen },
  { id: "field", name: "Open field", Picture: FieldPicture, line: fieldLine, mark: ({ field }) => field.won || field.best, extra: (store, onSwap) => <SwapButtons store={store} onSwap={onSwap} />, play: PLAYS.field },
  { id: "rush", name: "Boss rush", Picture: RushPicture, line: rushLine, mark: ({ rush }) => rush.won || rush.best, play: PLAYS.rush },
  { id: "duel", name: "Two players", Picture: DuelPicture, line: duelLine, mark: ({ team }) => team.won || team.best, Screen: DuelScreen },
];
