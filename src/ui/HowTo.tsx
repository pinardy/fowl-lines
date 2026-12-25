import { useState, type ReactNode } from "react";
import type { FlockId, RaiderId } from "../game/types";
import { ABILITIES } from "../game/abilities";
import { FLOCK, FLOCK_ORDER } from "../game/flock";
import { RAIDERS, RAIDER_ORDER } from "../game/raiders";
import { MEDALS, RULES } from "../game/honours";
import { firstRound } from "../game/scout";
import { YARDS } from "../game/yards";
import { Corn, Egg, Icon } from "./Icons";
import { Medal, Plate } from "./Medals";
import { BirdPicture, RaiderPicture } from "./Pictures";

const TABS = { play: "How to play", flock: "The flock", raiders: "The raiders", bosses: "The bosses", medals: "Medals" };
type Tab = keyof typeof TABS;

/** All of them together are more than a phone has room for, so the bosses have a page of their own. */
const ORDINARY = RAIDER_ORDER.filter((kind) => !RAIDERS[kind].boss);
const BOSSES = RAIDER_ORDER.filter((kind) => RAIDERS[kind].boss);
/** This many faces or fewer go three to a row, and each can be bigger. */
const FEW = 12;
/** More than this many go five to a row, or each would have to be smaller. */
const MANY = 16;

/** Enough to start with, and no more: the game says the rest when it comes up. Each has to fit a phone in a line or two. */
const STEPS: [picture: ReactNode, name: string, text: string][] = [
  [<Egg size={56} />, "Guard the eggs", "Raiders follow the path to the henhouse. No eggs, no game."],
  [<BirdPicture kind="henrietta" w={64} h={64} />, "Place chickens", "Tap a card, then the grass by the path. Hay bales add reach."],
  [<Corn size={56} />, "Earn corn", "Every raider seen off pays. Spend it on your flock."],
  [<BirdPicture kind="ziggy" w={64} h={64} />, "Upgrade them", "Tap a chicken. Two steps of one rosette earn a trick."],
  [<BirdPicture kind="rusty" w={64} h={64} />, "Use their tricks", "Tap the buttons beside the yard during a round."],
  [<RaiderPicture kind="weasel" w={64} h={50} />, "Send rounds early", "Tap the round button twice for extra corn."],
];

/** Everybody's picture on one side, and whoever is picked on the other. */
function Gallery<Kind extends string>({
  kinds,
  names,
  picture,
  about,
}: {
  kinds: readonly Kind[];
  names: Record<Kind, { name: string }>;
  picture(kind: Kind, w: number, h: number): ReactNode;
  about(kind: Kind): ReactNode;
}) {
  const [picked, setPicked] = useState(kinds[0]);
  const few = kinds.length <= FEW;
  const [w, h] = few ? [106, 74] : [76, 58];
  return (
    <div className={`gallery${kinds.length > MANY ? " crowd" : ""}`}>
      <div className={`faces${few ? " few" : ""}`}>
        {kinds.map((kind) => (
          <button key={kind} className={kind === picked ? "on" : ""} onClick={() => setPicked(kind)} aria-pressed={kind === picked}>
            {picture(kind, w, h)}
            {names[kind].name}
          </button>
        ))}
      </div>
      <div className="about" aria-live="polite">
        {picture(picked, 150, 120)}
        <h3>{names[picked].name}</h3>
        {about(picked)}
      </div>
    </div>
  );
}

const aboutBird = (kind: FlockId) => {
  const trick = ABILITIES[kind];
  return (
    <>
      <div className="facts">
        {FLOCK[kind].role}
        {" · "}
        <Corn size={20} />
        {FLOCK[kind].cost}
      </div>
      <p>{FLOCK[kind].tip}</p>
      {trick && (
        <p className="does">
          <b>{`Trick: ${trick.name}`}</b>
          {trick.blurb}
        </p>
      )}
    </>
  );
};

/** Where to look out for a raider. A boss who belongs to one yard is not to be met anywhere else. */
function whereabouts(kind: RaiderId): string {
  const homes = YARDS.filter((_, map) => firstRound(kind, map));
  return RAIDERS[kind].boss && homes.length === 1 ? `Only at ${homes[0].name}` : `From round ${firstRound(kind)}`;
}

const aboutRaider = (kind: RaiderId) => {
  const { eggs, blurb, robs } = RAIDERS[kind];
  return (
    <>
      <div className="facts">{`${whereabouts(kind)} · Takes ${robs ? "corn" : eggs > 50 ? "every egg" : eggs === 1 ? "1 egg" : `${eggs} eggs`}`}</div>
      <p>{blurb}</p>
    </>
  );
};

/** The rules, and a page each on the birds, the raiders and the medals. */
export function HowTo({ onClose }: { onClose(): void }) {
  const [tab, setTab] = useState<Tab>("play");
  return (
    <div className="sheet-back">
      <div className="sheet how" role="dialog" aria-label="How to play">
        <div className="tabs">
          {(Object.keys(TABS) as Tab[]).map((id) => (
            <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
              {TABS[id]}
            </button>
          ))}
          <button className="round-btn small" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="scroll">
          {tab === "play" && (
            <div className="steps">
              {STEPS.map(([picture, name, text]) => (
                <div key={name}>
                  {picture}
                  <div>
                    <b>{name}</b>
                    <p>{text}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          {tab === "flock" && <Gallery key="flock" kinds={FLOCK_ORDER} names={FLOCK} picture={(kind, w, h) => <BirdPicture kind={kind} w={w} h={h} />} about={aboutBird} />}
          {(tab === "raiders" || tab === "bosses") && (
            <Gallery key={tab} kinds={tab === "bosses" ? BOSSES : ORDINARY} names={RAIDERS} picture={(kind, w, h) => <RaiderPicture kind={kind} w={w} h={h} />} about={aboutRaider} />
          )}
          {tab === "medals" && (
            <ul className="almanac">
              {MEDALS.map((m) => (
                <li key={m.id}>
                  <Medal id={m.id} size={44} />
                  <div>
                    <b>{m.name}</b>
                    <p>{m.text}</p>
                  </div>
                </li>
              ))}
              {RULES.map((r) => (
                <li key={r.id}>
                  <Plate id={r.id} size={44} />
                  <div>
                    <b>
                      {r.name} <em>Handicap</em>
                    </b>
                    <p>{r.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {/* Nobody on a phone has any keys to press. */}
        {tab === "play" && <p className="keys">Keys: Space sends or pauses · N sends early · F speed · 1 to =, A, S, D and H pick a card · Q to ], Z to V tricks · G swings a gate · K sends Bramble · Delete sells · Ctrl+Z undoes it · Esc lets go</p>}
        <button className="big" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}
