import { describe, expect, it } from "vitest";
import { fieldFrom } from "../game/swap";
import { linkTo, sentHere } from "./links";

const CODE = "14WYEWPKG2AN4NE43P03";
const at = (href: string) => new URL(href) as unknown as Location;

describe("a link to a field", () => {
  it("is the page's own address with the code after the #, and nothing else that was in it", () => {
    const link = linkTo(CODE, at("https://me:secret@example.com/fowl-lines/?who=me#field=OLD"), false);
    expect(link).toBe(`https://example.com/fowl-lines/#field=${CODE}`);
    expect(fieldFrom(link).code).toBe(CODE);
    expect(sentHere(new URL(link).hash)).toBe(CODE);
  });

  it("is not to be had where it would lead nobody back", () => {
    for (const href of ["file:///home/me/fowl-lines.html", "blob:https://example.com/1234", "about:srcdoc", "data:text/html,hello"]) expect(linkTo(CODE, at(href), false)).toBe("");
    // Shown inside another page, whose address is not this one's.
    expect(linkTo(CODE, at("https://example.com/"), true)).toBe("");
    expect(linkTo("", at("https://example.com/"), false)).toBe("");
  });

  it("is only ever read as far as a code could go", () => {
    for (const hash of ["", "#", "#top", "#field", "field=ABC"]) expect(sentHere(hash)).toBe("");
    expect(sentHere(`#field=${"A".repeat(1e5)}`).length).toBeLessThan(300);
  });
});
