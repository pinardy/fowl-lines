import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type MutableRefObject, type ReactNode } from "react";
import type { Point } from "../game/types";

// Everything is laid out on a stage of 1280 by 720, scaled to fit the screen. On a phone held upright the whole
// stage is turned a quarter, so it fills the screen once the phone is turned, whether or not the phone turns its own.
//
// A phone shrinks the stage to about half, so there the writing on it is made bigger (".phone" in the stylesheets). Most
// phones are also longer than 16 by 9, and the stage is widened to match, which all goes to the side panel.

const STAGE_W = 1280;
const STAGE_H = 720;
/** The widest it gets, on a phone. */
const STAGE_MOST = 1480;
/** From this width there is room for the wide side panel (".roomy" in the stylesheets). */
const ROOMY = 1400;
/** Drawn smaller than this, it is on a phone. */
const PHONE = 0.7;

/** Whether the stage is shrunk so far that writing on it has to be bigger to be read. */
export const isSmall = (fit: Fit): boolean => fit.scale < PHONE;

/** How the stage sits on the screen: its scale, and where its top left corner is. */
interface Fit {
  scale: number;
  turned: boolean;
  ox: number;
  oy: number;
}

const FitContext = createContext<MutableRefObject<Fit>>({ current: { scale: 1, turned: false, ox: 0, oy: 0 } });
/** Kept in a ref, so that reading it every frame does not mean drawing the page again when it changes. */
export const useFit = () => useContext(FitContext);

/** Where a pointer is on the stage, from where it is on the screen. */
export function toStage(fit: Fit, x: number, y: number): Point {
  if (fit.turned) return { x: (y - fit.oy) / fit.scale, y: (fit.ox - x) / fit.scale };
  return { x: (x - fit.ox) / fit.scale, y: (y - fit.oy) / fit.scale };
}

export function Stage({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const fit = useRef<Fit>({ scale: 1, turned: false, ox: 0, oy: 0 });
  const [style, setStyle] = useState<CSSProperties>({ visibility: "hidden" });
  const [kind, setKind] = useState("");
  useEffect(() => {
    const el = frame.current!;
    let was = { width: 0, height: 0 };
    const measure = () => {
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) return;
      // A keyboard that takes the page's room, and does not go over it, would leave the stage too small to read what is typed.
      if (box.width === was.width && box.height < was.height && document.activeElement?.tagName === "TEXTAREA") return;
      was = box;
      const turned = box.height > box.width * 1.05;
      const long = turned ? box.height : box.width;
      const short = turned ? box.width : box.height;
      const scale = Math.min(long / STAGE_W, short / STAGE_H);
      const phone = scale < PHONE;
      const across = phone ? Math.min(STAGE_MOST, Math.floor(long / scale)) : STAGE_W;
      const w = (turned ? STAGE_H : across) * scale;
      const h = (turned ? across : STAGE_H) * scale;
      const left = (box.width - w) / 2;
      const top = (box.height - h) / 2;
      fit.current = { scale, turned, ox: box.left + left + (turned ? w : 0), oy: box.top + top };
      setKind(`${phone ? " phone" : ""}${across >= ROOMY ? " roomy" : ""}`);
      setStyle({ width: across, transform: `translate(${left + (turned ? w : 0)}px, ${top}px) rotate(${turned ? 90 : 0}deg) scale(${scale})` });
      window.dispatchEvent(new Event("stagefit"));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    window.addEventListener("orientationchange", measure);
    return () => {
      watch.disconnect();
      window.removeEventListener("orientationchange", measure);
    };
  }, []);
  return (
    <div className="viewport">
      <div className="fit" ref={frame}>
        <FitContext.Provider value={fit}>
          <div className={`stage${kind}`} style={style}>
            {children}
          </div>
        </FitContext.Provider>
      </div>
    </div>
  );
}
