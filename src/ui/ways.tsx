import type { ReactNode } from "react";
import { DuelPicture, DuelScreen, duelLine } from "./Duel";
import { FieldPicture, FieldScreen, fieldLine } from "./Field";
import { FoxPicture, FoxScreen, foxLine } from "./Fox";
import { Plates } from "./Medals";
import { PuzzlePicture, PuzzleScreen, puzzleLine, puzzleMark } from "./Puzzles";
import { RushPicture, RushScreen, rushLine } from "./Rush";
import { SeasonPicture, seasonLine } from "./Season";
import type { Change, Store } from "./store";

// What there is to play besides holding a yard, for the other half of the title. Each has its own file: its picture, a line
// to say how far it has got, and the screen it is played on.

export type WayId = "season" | "puzzle" | "fox" | "field" | "rush" | "duel";

export interface WayProps {
  store: Store;
  onStore: Change;
  onQuit(): void;
  /** It is to be a new one, though there is one to go on with. */
  again: boolean;
}

export interface WayDef {
  id: WayId;
  name: string;
  Picture(): ReactNode;
  /** One short line: how far it has got, or what it is. */
  line(store: Store): string;
  /** What goes in the corner of its picture: that it has been done, or a number, or nothing. */
  mark(store: Store): boolean | number;
  /** Whether there is one to go on with. */
  going(store: Store): boolean;
  /** Anything else for its card. */
  extra?(store: Store): ReactNode;
  /** What it is played on. A season has none, as it is played like any yard. */
  Screen?(props: WayProps): ReactNode;
}

export const WAYS: readonly WayDef[] = [
  {
    id: "season",
    name: "The long season",
    Picture: SeasonPicture,
    line: seasonLine,
    mark: ({ season }) => season.won || season.best,
    going: ({ away }) => !!away,
    extra: ({ season }) => season.ruled.length > 0 && <Plates rules={season.ruled} says="Won with" />,
  },
  { id: "puzzle", name: "Puzzles", Picture: PuzzlePicture, line: puzzleLine, mark: puzzleMark, going: () => false, Screen: PuzzleScreen },
  { id: "fox", name: "Be the fox", Picture: FoxPicture, line: foxLine, mark: ({ stolen }) => stolen.filter((n) => n > 0).length, going: () => false, Screen: FoxScreen },
  { id: "field", name: "Open field", Picture: FieldPicture, line: fieldLine, mark: ({ field }) => field.won || field.best, going: ({ open }) => !!open, Screen: FieldScreen },
  { id: "rush", name: "Boss rush", Picture: RushPicture, line: rushLine, mark: ({ rush }) => rush.won || rush.best, going: ({ parade }) => !!parade, Screen: RushScreen },
  { id: "duel", name: "Two players", Picture: DuelPicture, line: duelLine, mark: () => false, going: () => false, Screen: DuelScreen },
];
