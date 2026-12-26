// A friend's field by way of the page's address. Nothing is sent anywhere: the code goes after the #, which a browser keeps
// to itself. The game is also passed about as a single file, and shown inside other pages, and then there is no address
// that would lead anybody back here, so there is only the code.

const MARK = "#field=";

type Address = Pick<Location, "protocol" | "origin" | "pathname">;

/** The link that opens a field, or nothing if the page has no address of its own. `framed` is whether it is shown inside another. */
export const linkTo = (code: string, at: Address = location, framed: boolean = window.parent !== window): string =>
  code && !framed && /^https?:$/.test(at.protocol) ? `${at.origin}${at.pathname}${MARK}${code}` : "";

/** What the page was opened with, as it stands and not to be trusted, or nothing. */
export function sentHere(hash: string = location.hash): string {
  return hash.startsWith(MARK) ? hash.slice(MARK.length, MARK.length + 200) : "";
}

/** Takes it out of the address, so that it is not asked about again. */
export function forgetSent() {
  if (!sentHere()) return;
  try {
    history.replaceState(history.state, "", `${location.pathname}${location.search}`);
  } catch {
    /* not allowed here */
  }
}

/** Puts some words on the clipboard, one way or another. Says whether they got there. */
export async function copyWords(words: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(words);
    return true;
  } catch {
    /* there is none, or it is not allowed: there is an older way */
  }
  const box = document.createElement("textarea");
  box.value = words;
  box.readOnly = true;
  box.className = "unseen-words";
  document.body.append(box);
  box.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    box.remove();
  }
}
