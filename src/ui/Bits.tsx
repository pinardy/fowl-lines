import type { CSSProperties, ReactNode } from "react";
import { Icon } from "./Icons";
import type { Change, Store } from "./store";
import { useTwice } from "./useTwice";

// The small things that most screens have: their round buttons, and a sheet to go over them.

/** The buttons for the music and the sound. Asking for music while the sound is off is asking for both. */
export function SoundButtons({ store, onStore, plain }: { store: Store; onStore: Change; /** Only the one for the sound. */ plain?: boolean }) {
  const music = store.music && !store.muted;
  return (
    <>
      {!plain && (
        <button className={`round-btn${music ? "" : " off"}`} onClick={() => onStore((s) => (s.muted ? { muted: false, music: true } : { music: !s.music }))} aria-label={music ? "Music off" : "Music on"}>
          <Icon name="music" />
        </button>
      )}
      <button className="round-btn" onClick={() => onStore((s) => ({ muted: !s.muted }))} aria-label={store.muted ? "Sound on" : "Sound off"}>
        <Icon name={store.muted ? "mute" : "sound"} />
      </button>
    </>
  );
}

/** `size` is for a bigger one than goes at the top of a panel. */
export const CloseButton = ({ onClose, size, says = "Close" }: { onClose(): void; size?: number; says?: string }) => (
  <button className={`round-btn${size ? "" : " small"}`} onClick={onClose} aria-label={says}>
    <Icon name="close" size={size ?? 18} />
  </button>
);

/** The top of a panel: a picture, a name, and the way out of it. */
export const PanelHead = ({ picture, name, onClose, children }: { picture?: ReactNode; name: string; onClose(): void; children?: ReactNode }) => (
  <div className="panel-head">
    {picture}
    <div>
      <b>{name}</b>
      {children}
    </div>
    <CloseButton onClose={onClose} />
  </div>
);

export const MenuButton = ({ onMenu, className = "" }: { onMenu(): void; className?: string }) => (
  <button className={`round-btn${className && ` ${className}`}`} onClick={onMenu} aria-label="Menu">
    <Icon name="menu" />
  </button>
);

/** Something that goes over everything else until it is seen to. `says` is what it is, for whoever cannot see it. */
export const Sheet = ({ says, className = "", behind = "", style, children }: { says: string; className?: string; /** What the shade behind it is. */ behind?: string; /** Where that is, if not everywhere. */ style?: CSSProperties; children: ReactNode }) => (
  <div className={`sheet-back${behind && ` ${behind}`}`} style={style}>
    <div className={`sheet${className && ` ${className}`}`} role="dialog" aria-label={says}>
      {children}
    </div>
  </div>
);

/** A big button for what cannot be taken back, which wants two taps. `again` is what it says after the first. */
export function SureButton({ children, again, sure, onSure }: { children: ReactNode; again: string; /** There is nothing to ask about. */ sure?: boolean; onSure(): void }) {
  const { armed, tap } = useTwice(onSure, sure);
  return (
    <button className={`big ${armed ? "lit" : "plain"}`} onClick={tap}>
      {armed ? again : children}
    </button>
  );
}

/** The menu of anything that is too short to be saved. */
export const PauseMenu = ({ onResume, children }: { onResume(): void; children: ReactNode }) => (
  <Sheet says="Paused">
    <h2>Paused</h2>
    <button className="big" onClick={onResume}>
      Carry on
    </button>
    {children}
  </Sheet>
);
