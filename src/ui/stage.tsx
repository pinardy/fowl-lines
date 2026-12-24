import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type MutableRefObject, type ReactNode } from "react";
import type { Point } from "../game/types";

// Everything is laid out on a stage of 1280 by 720, scaled to fit the screen. On a phone held upright the whole
// stage is turned a quarter, so it fills the screen once the phone is turned, whether or not the phone turns its own.

const STAGE_W = 1280;
const STAGE_H = 720;

/** How the stage sits on the screen: its scale, and where its top left corner is. */
export interface Fit {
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
  useEffect(() => {
    const el = frame.current!;
    const measure = () => {
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const turned = box.height > box.width * 1.05;
      const scale = turned ? Math.min(box.height / STAGE_W, box.width / STAGE_H) : Math.min(box.width / STAGE_W, box.height / STAGE_H);
      const w = (turned ? STAGE_H : STAGE_W) * scale;
      const h = (turned ? STAGE_W : STAGE_H) * scale;
      const left = (box.width - w) / 2;
      const top = (box.height - h) / 2;
      fit.current = { scale, turned, ox: box.left + left + (turned ? w : 0), oy: box.top + top };
      setStyle({ transform: `translate(${left + (turned ? w : 0)}px, ${top}px) rotate(${turned ? 90 : 0}deg) scale(${scale})` });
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
          <div className="stage" style={style}>
            {children}
          </div>
        </FitContext.Provider>
      </div>
    </div>
  );
}
