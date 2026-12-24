import { Icon } from "./Icons";

// Stopping the yard to have a look round it, or to put somebody down in peace. A sheet stops the game too, but this leaves everything
// in reach. It only means anything during a round, as nothing moves between them, so then there is just the menu.

interface Props {
  /** There is a round out, so there is something to stop. */
  busy: boolean;
  frozen: boolean;
  onFreeze(): void;
  onMenu(): void;
}

/** The last buttons along the top: the menu between rounds, a rest during one, and while the yard is stopped, both the menu and the way back. */
export function Rest({ busy, frozen, onFreeze, onMenu }: Props) {
  if (!busy)
    return (
      <button className="round-btn rest" onClick={onMenu} aria-label="Menu">
        <Icon name="menu" />
      </button>
    );
  return (
    <>
      {frozen && (
        <button className="menu-btn" onClick={onMenu}>
          <Icon name="menu" />
          Menu
        </button>
      )}
      <button className={`round-btn rest${frozen ? " go-on" : ""}`} onClick={onFreeze} aria-label={frozen ? "Play" : "Pause"}>
        <Icon name={frozen ? "play" : "pause"} />
      </button>
      {frozen && (
        <div className="paused" role="status">
          Paused
        </div>
      )}
    </>
  );
}
