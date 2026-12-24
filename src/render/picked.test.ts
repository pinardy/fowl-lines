import { describe, expect, it } from "vitest";
import type { Game } from "../game/types";
import { step } from "../game/engine";
import { bring, rich, round } from "../game/testing";
import { isRightOn, raiderAt } from "./picked";

const yard = (): Game => round(rich());

describe("tapping a raider", () => {
  it("picks one that is under the finger, or not far off it", () => {
    const g = yard();
    const fox = bring(g, "fox", 300);
    expect(raiderAt(g, { x: fox.x, y: fox.y - 12 })).toBe(fox);
    expect(raiderAt(g, { x: fox.x + 38, y: fox.y - 12 })).toBe(fox);
    expect(raiderAt(g, { x: fox.x, y: fox.y + 24 })).toBe(fox);
    expect(raiderAt(g, { x: fox.x + 80, y: fox.y })).toBeUndefined();
    expect(isRightOn(g, fox, { x: fox.x, y: fox.y - 12 })).toBe(true);
    expect(isRightOn(g, fox, { x: fox.x + 38, y: fox.y - 12 })).toBe(false);
  });

  it("picks the nearest of a heap of them", () => {
    const g = yard();
    const heap = [300, 312, 324, 336].map((d) => bring(g, "weasel", d));
    for (const r of heap) expect(raiderAt(g, { x: r.x, y: r.y - 8 })).toBe(r);
  });

  it("picks one right under the finger before one beside it, however big", () => {
    const g = yard();
    const bruin = bring(g, "bruin", 300);
    const fox = bring(g, "fox", 370);
    expect(raiderAt(g, { x: bruin.x + (fox.x - bruin.x) * 0.55, y: bruin.y - 30 + (fox.y - bruin.y) * 0.55 })).toBe(bruin);
    expect(raiderAt(g, { x: fox.x, y: fox.y - 12 })).toBe(fox);
  });

  it("looks for a flyer up in the air", () => {
    const g = yard();
    const hawk = bring(g, "hawk", 300);
    expect(raiderAt(g, { x: hawk.x, y: hawk.y - 60 })).toBe(hawk);
    expect(raiderAt(g, { x: hawk.x, y: hawk.y + 24 })).toBeUndefined();
  });

  it("only picks a mole that can be seen", () => {
    const g = yard();
    const mole = bring(g, "mole", 300);
    expect(raiderAt(g, mole)).toBeUndefined();
    mole.shownUntil = g.tick + 10;
    expect(raiderAt(g, mole)).toBe(mole);
  });

  it("goes by where a quick one was, if it has run out from under the finger", () => {
    const g = yard();
    const weasel = bring(g, "weasel", 200);
    const at = { x: weasel.x, y: weasel.y };
    for (let i = 0; i < 50; i++) step(g);
    expect(raiderAt(g, at)).toBeUndefined();
    expect(raiderAt(g, at, 50)).toBe(weasel);
  });
});
