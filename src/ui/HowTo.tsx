import { useState } from "react";
import { FLOCK, FLOCK_ORDER } from "../game/flock";
import { RAIDERS, RAIDER_ORDER } from "../game/raiders";
import { firstRound } from "../game/scout";
import { Corn, Egg, Icon } from "./Icons";
import { BirdPicture, RaiderPicture } from "./Pictures";

/** The rules, and a page each on the birds and the raiders. */
export function HowTo({ onClose }: { onClose(): void }) {
  const [tab, setTab] = useState<"play" | "flock" | "raiders">("play");
  return (
    <div className="sheet-back">
      <div className="sheet how" role="dialog" aria-label="How to play">
        <div className="tabs">
          {(["play", "flock", "raiders"] as const).map((id) => (
            <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
              {id === "play" ? "How to play" : id === "flock" ? "The flock" : "The raiders"}
            </button>
          ))}
          <button className="round-btn small" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="scroll">
          {tab === "play" && (
            <div className="steps">
              <div>
                <Egg size={34} />
                <p>
                  <b>Keep the eggs.</b>
                  {" Raiders come out of the hedge on the right and follow the path to the henhouse. Each one that gets in takes eggs. No eggs, no game."}
                </p>
              </div>
              <div>
                <BirdPicture kind="henrietta" w={40} h={40} />
                <p>
                  <b>Put chickens beside the path.</b>
                  {
                    " Tap a card, then tap the grass. Or drag her out of the card and let go. The ring shows how far she reaches. With a mouse, click the card and click the grass; right-click or Esc lets go."
                  }
                </p>
              </div>
              <div>
                <Corn size={34} />
                <p>
                  <b>Corn pays for everything.</b>
                  {" You get some for every raider seen off and more for holding the round. Goldie scratches up extra."}
                </p>
              </div>
              <div>
                <BirdPicture kind="ziggy" w={40} h={40} />
                <p>
                  <b>Tap a chicken to upgrade her.</b>
                  {
                    " Each has two rosettes, red and blue, of two steps each. She can finish one and take the first step of the other. You can also choose who she aims at (the first raider, the last, the strongest or the closest) and sell her for most of what she cost."
                  }
                </p>
              </div>
              <div>
                <BirdPicture kind="dot" w={40} h={40} />
                <p>
                  <b>Mind where she stands.</b>
                  {
                    " A hay bale gives her 20% more range. After dark she loses 25%, unless she is in Dot's lantern light (Rusty does not mind). Mud slows whoever walks through it."
                  }
                </p>
              </div>
              <div>
                <RaiderPicture kind="mole" w={40} h={34} />
                <p>
                  <b>Some raiders need the right bird.</b>
                  {
                    " Moles cannot be aimed at without Dot's lantern or Rusty's crow. Hawks and magpies fly over honey and boots. Buckets shrug off eggs, but not quills or boots. You are warned before each new kind arrives, and told who to bring."
                  }
                </p>
              </div>
              <div>
                <RaiderPicture kind="stoat" w={44} h={34} />
                <p>
                  <b>Get the egg back.</b>
                  {
                    " A stoat takes an egg and runs back up the path with it. See it off before the hedge and the egg is yours again. A skunk slows down every chicken near it, and a sow leaves five piglets behind her."
                  }
                </p>
              </div>
              <div>
                <span className="keys">Space</span>
                <p>
                  <b>Send them</b>
                  {
                    " starts the round when you are ready, and the button beside it runs the game at up to four times the speed. Keys: Space sends or pauses, F changes speed, 1 to 0 pick a card, Delete sells, Esc lets go."
                  }
                </p>
              </div>
            </div>
          )}
          {tab === "flock" && (
            <ul className="almanac">
              {FLOCK_ORDER.map((kind) => (
                <li key={kind}>
                  <BirdPicture kind={kind} w={64} h={60} />
                  <div>
                    <b>
                      {FLOCK[kind].name} <em>{FLOCK[kind].role}</em>
                      <span>
                        <Corn size={15} />
                        {FLOCK[kind].cost}
                      </span>
                    </b>
                    <p>{FLOCK[kind].blurb}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {tab === "raiders" && (
            <ul className="almanac">
              {RAIDER_ORDER.map((kind) => (
                <li key={kind}>
                  <RaiderPicture kind={kind} w={76} h={60} />
                  <div>
                    <b>
                      {RAIDERS[kind].name}{" "}
                      <em>
                        {"From round "}
                        {firstRound(kind)}
                      </em>
                      <span>
                        <Egg size={15} />
                        {RAIDERS[kind].eggs > 50 ? "all" : RAIDERS[kind].eggs}
                      </span>
                    </b>
                    <p>{RAIDERS[kind].blurb}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button className="big" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}
