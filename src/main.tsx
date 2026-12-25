import "./styles/index.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { live, readStore, slotOf } from "./ui/store";

// Offline support when served from a real origin. On a single-file preview there is no sw.js, and some
// frames refuse service workers outright; either way the game carries on without one.
if (import.meta.env.PROD && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    try {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    } catch {
      /* no service workers here */
    }
  });
}

function start(kept: unknown) {
  // What the browser has stored, with the game the host kept across a reload, if it kept one.
  const stored = readStore();
  const handed = kept && typeof kept === "object" && "best" in kept ? readStore(kept) : null;
  const first = handed ? { ...stored, game: handed.game ?? stored.game, away: handed.away ?? stored.away, open: handed.open ?? stored.open, parade: handed.parade ?? stored.parade } : stored;
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App first={first} />
    </React.StrictMode>,
  );
}

/** The page's host can hand state back after it reloads the page for a new version. */
interface Hot {
  ready?(go: (data: unknown) => void): void;
  data?: unknown;
  snapshot?(take: () => unknown): void;
}

const hot = (window as { claude?: { hot?: Hot } }).claude?.hot;
hot?.snapshot?.(() => {
  const store = readStore();
  const game = live.game?.();
  const slot = game && slotOf(game);
  return slot ? { ...store, [slot]: game } : store;
});
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
