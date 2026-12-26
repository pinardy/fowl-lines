import type { ReactNode } from "react";
import type { Game, Raider } from "../game/types";
import { pays } from "../game/blows";
import { FLOCK } from "../game/flock";
import { plightOf, type Plight } from "../game/plight";
import { RAIDERS } from "../game/raiders";
import { beakful } from "../game/rook";
import { bossTakes, isRush } from "../game/rush";
import { bringFor } from "../game/scout";
import { CloseButton } from "./Bits";
import { Corn, Egg } from "./Icons";
import { drawWaifPicture } from "../render/chick";
import { BirdPicture, Drawing, RaiderPicture } from "./Pictures";

/** What each plight is called, for whoever cannot see the picture of it, and the picture. */
const PLIGHTS: Record<Plight, [says: string, picture: ReactNode]> = {
  under: [
    "Underground",
    <>
      <path d="M2 18 Q12 1 22 18 Z" fill="#7a5233" />
      <path d="M6 16 Q11 7 16 16 Z" fill="#96703f" />
    </>,
  ],
  stunned: [
    "Stunned",
    <path d="M12 2.5 L14.7 9 L21.6 9.5 L16.3 14 L18 20.8 L12 17.1 L6 20.8 L7.7 14 L2.4 9.5 L9.3 9 Z" fill="#f0c24f" stroke="#c99a2a" strokeWidth="1.4" strokeLinejoin="round" />,
  ],
  honeyed: [
    "Stuck in honey",
    <>
      <path d="M12 2 C16 8 19 11 19 15 A7 7 0 0 1 5 15 C5 11 8 8 12 2 Z" fill="#f0b840" stroke="#c98a2a" strokeWidth="1.4" />
      <path d="M8.4 14.6 A3.6 3.6 0 0 0 11 18.4" fill="none" stroke="#fff6e3" strokeWidth="1.8" strokeLinecap="round" />
    </>,
  ],
  burning: [
    "On fire",
    <>
      <path d="M13 1.5 C14 7 20 9 19 15.5 A7 7 0 0 1 5 15.5 C5 11 8 11 8.4 6.5 C10.6 7.6 11 9 11 10 C12.6 8 13.4 5 13 1.5 Z" fill="#e8622c" />
      <path d="M12.4 11 C13 14 16 14.6 15.4 18 A3.6 3.6 0 0 1 8.6 18 C8.4 15 11.6 14.4 12.4 11 Z" fill="#f7c948" />
    </>,
  ],
  wading: ["Wading", <path d="M2 8 Q5.3 4 8.7 8 T15.3 8 T22 8 M2 16 Q5.3 12 8.7 16 T15.3 16 T22 16" fill="none" stroke="#3a86b5" strokeWidth="3.2" strokeLinecap="round" />],
  aloft: [
    "Up on a beam",
    <>
      <path d="M1 14.5 H23 V20 H1 Z" fill="#a56c3d" stroke="#4b2c19" strokeWidth="1.4" />
      <path d="M12 1.5 L18 8 H14.2 V12.5 H9.8 V8 H6 Z" fill="#3a86b5" />
    </>,
  ],
  sliding: ["Sliding on ice", <path d="M12 2.5 V21.5 M3.8 7.2 L20.2 16.8 M20.2 7.2 L3.8 16.8 M9 3.5 L12 6 L15 3.5 M9 20.5 L12 18 L15 20.5" fill="none" stroke="#4a9cc4" strokeWidth="2.4" strokeLinecap="round" />],
  curled: [
    "Curled up",
    <>
      <path d="M12.0 1.0 L14.1 4.1 L17.5 2.5 L17.8 6.2 L21.5 6.5 L19.9 9.9 L23.0 12.0 L19.9 14.1 L21.5 17.5 L17.8 17.8 L17.5 21.5 L14.1 19.9 L12.0 23.0 L9.9 19.9 L6.5 21.5 L6.2 17.8 L2.5 17.5 L4.1 14.1 L1.0 12.0 L4.1 9.9 L2.5 6.5 L6.2 6.2 L6.5 2.5 L9.9 4.1 Z" fill="#5b3f2b" />
      <path d="M8 9.5 L9.6 11 M12 7.5 V9.8 M16 9.5 L14.4 11 M8.6 15 L10 13.8 M15.4 15 L14 13.8" stroke="#e4c79c" strokeWidth="1.5" strokeLinecap="round" />
    </>,
  ],
  over: [
    "Belly up",
    <>
      <path d="M20.4 13.3 L22.6 15.6 L19.1 16.5 L19.6 19.3 L16.1 18.8 L14.8 21.4 L12.0 19.6 L9.2 21.4 L7.9 18.8 L4.4 19.3 L4.9 16.5 L1.4 15.6 L3.6 13.3 Z" fill="#5b3f2b" />
      <path d="M7 12 L6 5.6 M10.4 12 L10 4.6 M13.8 12 L14.4 4.6 M17 12 L18.4 5.6" stroke="#8a6143" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="12" cy="12.8" rx="8.4" ry="3.8" fill="#f1dcb8" />
      <circle cx="3.4" cy="11" r="1.9" fill="#2b1a12" />
    </>,
  ],
  eating: [
    "Eating from a bed",
    <>
      <path d="M15 8 L14 1.5 M15.6 8.4 L20 3 M16 9 L22.5 10" stroke="#4d9a4c" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M3 21.5 Q6 9 13.5 7 Q18 8.5 16.8 11.6 Q14 17.5 3 21.5 Z" fill="#e8792a" />
      <path d="M8.6 13.6 L11 15 M11.8 10.6 L13.8 12.2" stroke="#b9551a" strokeWidth="1.5" strokeLinecap="round" />
    </>,
  ],
  grazing: [
    "Eating the hay",
    <>
      <path d="M2.5 7 H21.5 V20 H2.5 Z" fill="#f0c24f" stroke="#a87c1f" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8 7 V20 M16 7 V20" stroke="#8a5a22" strokeWidth="1.8" />
      <path d="M15 1.5 A6.4 6.4 0 0 0 23.5 9.5 V1.5 Z" fill="#fff6e3" stroke="#a87c1f" strokeWidth="1.4" />
    </>,
  ],
  awed: [
    "Dazzled by Percy: takes more damage",
    <>
      <ellipse cx="12" cy="12" rx="9.4" ry="10.8" fill="#e3b04b" stroke="#2b1a12" strokeWidth="1.8" />
      <ellipse cx="12" cy="11" rx="6.4" ry="7.6" fill="#35b3a6" />
      <ellipse cx="12" cy="9.8" rx="4" ry="4.4" fill="#23407f" />
    </>,
  ],
};

/** What a rook is after, or has already: corn, and no eggs. */
function Beak({ g, r }: { g: Game; r: Raider }) {
  const n = r.beak || beakful(g, r);
  return (
    <span className={r.beak ? "has" : ""} role="img" aria-label={r.beak ? `Has ${n} of your corn` : `Takes ${n} corn if she gets in`}>
      <Corn size={30} />
      {`−${n}`}
    </span>
  );
}

const LostChickPicture = () => (
  <Drawing
    w={34}
    h={36}
    paint={(ctx) => {
      ctx.translate(18, 33);
      drawWaifPicture(ctx, 0.46);
    }}
  />
);

/** What takes the shop's place while a raider is picked: how much is left of it, what it is after and what it pays, and what to do about it. */
export function RaiderPanel({ g, r, onClose }: { g: Game; r: Raider; onClose(): void }) {
  const { name, eggs, blurb } = RAIDERS[r.kind];
  const bring = bringFor(r.kind);
  const left = Math.max(1, Math.ceil(r.hp));
  const takes = r.loot || (isRush(g) && RAIDERS[r.kind].boss ? bossTakes(r) : eggs);
  const all = takes > 50;
  const robs = !!RAIDERS[r.kind].robs;
  // What it has already got hold of, which is lost if it gets back to the hedge.
  const has = r.bird ? `Has ${FLOCK[r.bird.kind].name}` : r.chick ? "Has the lost chick" : r.gold ? "Has the golden egg" : r.loot ? `Has ${takes === 1 ? "an egg" : `${takes} eggs`}` : "";
  return (
    <div className="panel raider">
      <div className="mugshot">
        {/* With his bucket off he is a fox like any other. */}
        <RaiderPicture kind={r.kind === "bucket" && r.bucket <= 0 ? "fox" : r.kind} w={132} h={98} />
        <CloseButton onClose={onClose} size={24} />
        <b>{name}</b>
      </div>
      {r.bucketMax > 0 && (
        <div className="health tin" role="img" aria-label={`Bucket: ${Math.ceil(r.bucket)} left`}>
          <i style={{ width: `${(r.bucket / r.bucketMax) * 100}%` }} />
          <span>{Math.ceil(r.bucket)}</span>
        </div>
      )}
      <div className="health" role="img" aria-label={`Health: ${left} left`}>
        <i style={{ width: `${Math.max(0, Math.min(100, (r.hp / r.max) * 100))}%` }} />
        <span>{left}</span>
      </div>
      <div className="stakes">
        {robs ? (
          <Beak g={g} r={r} />
        ) : (
          <span className={has ? "has" : ""} role="img" aria-label={has || `Takes ${all ? "every egg" : takes === 1 ? "1 egg" : `${takes} eggs`} if it gets in`}>
            {r.bird ? <BirdPicture kind={r.bird.kind} w={34} h={36} /> : r.chick ? <LostChickPicture /> : <Egg size={30} gold={r.gold} />}
            {r.bird || r.gold || r.chick ? "−1" : all ? "All" : `−${takes}`}
          </span>
        )}
        <span role="img" aria-label={`Pays ${pays(g, r)} corn`}>
          <Corn size={30} />
          {`+${pays(g, r)}`}
        </span>
      </div>
      <p className="blurb">{blurb}</p>
      {bring.length > 0 && (
        <div className="answers" role="img" aria-label={`Bring ${bring.map((kind) => FLOCK[kind].name).join(", ")}`}>
          Bring
          <div>
            {bring.map((kind) => (
              <BirdPicture key={kind} kind={kind} w={54} h={54} />
            ))}
          </div>
        </div>
      )}
      <div className="plights">
        {plightOf(g, r).map((what) => (
          <svg key={what} viewBox="0 0 24 24" role="img" aria-label={PLIGHTS[what][0]}>
            {PLIGHTS[what][1]}
          </svg>
        ))}
      </div>
    </div>
  );
}
