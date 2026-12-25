import type { ReactNode } from "react";
import type { MedalId, RuleId } from "../game/types";
import { MEDALS, RULES } from "../game/honours";
import { BARN, BARN_DEEP, CARROT, CREAM, CREAM_DEEP, INK, LEAF, STRAW, STRAW_DEEP } from "../palette";

// Medals, which are rosettes off a farm show, and the little plates that stand for the handicaps.

/** Sixteen pleats round the edge. */
const PLEATS = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
const COLOURS: Record<MedalId, [ribbon: string, deep: string]> = {
  held: [BARN, BARN_DEEP],
  eggs: ["#3a6ea5", "#284f78"],
  goldie: [STRAW, STRAW_DEEP],
  few: [LEAF, "#1f6049"],
  hurry: ["#8a5a9c", "#5f3b6d"],
  golden: [CARROT, "#b8641c"],
};
const COB = <path d="M-3.4 4.6 Q-5 -2 0 -6 Q5 -2 3.4 4.6 Q0 7.4 -3.4 4.6 Z" />;
const EGG = "M0 -6 C3.2 -6 5 -1.4 5 1.4 C5 4.3 2.9 6 0 6 C-2.9 6 -5 4.3 -5 1.4 C-5 -1.4 -3.2 -6 0 -6 Z";
const CHICK = (
  <>
    <circle r="4.6" fill={STRAW} />
    <path d="M4 -0.6 L7 0.6 L4 1.8 Z" fill={CARROT} />
    <circle cx="1.8" cy="-1.2" r="0.9" fill={INK} />
  </>
);
const CENTRES: Record<MedalId, ReactNode> = {
  held: (
    <>
      <path d="M-5 5.4 V-0.6 L0 -5.6 L5 -0.6 V5.4 Z" fill={BARN} />
      <path d="M-1.7 5.4 V1.4 H1.7 V5.4 Z" fill={CREAM} />
    </>
  ),
  eggs: <path d={EGG} fill="#fff" stroke="#3a6ea5" strokeWidth="1.3" />,
  goldie: (
    <>
      <g fill={STRAW} stroke={STRAW_DEEP} strokeWidth="1">
        {COB}
      </g>
      <path d="M-5.6 5.2 L5.6 -5.2" stroke={BARN} strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  few: <g transform="translate(-0.8 0)">{CHICK}</g>,
  hurry: <path d="M-4.6 -4 L-0.4 0 L-4.6 4 M0.6 -4 L4.8 0 L0.6 4" fill="none" stroke="#8a5a9c" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />,
  golden: (
    <>
      <path d={EGG} fill={STRAW} stroke={STRAW_DEEP} strokeWidth="1.3" />
      <ellipse cx="-1.7" cy="-1.8" rx="1" ry="1.7" fill="#fff3bf" transform="rotate(22 -1.7 -1.8)" />
    </>
  ),
};

/** A rosette: pleats, two tails and a picture in the middle. One not won yet is only the shape of it. */
export function Medal({ id, size, off }: { id: MedalId; size: number; off?: boolean }) {
  const [ribbon, deep] = off ? ["#a08c74", "#857159"] : COLOURS[id];
  return (
    <svg className={`medal${off ? " off" : ""}`} width={size} height={size * 1.25} viewBox="-14 -14 28 35" aria-hidden="true">
      <path d="M-7 6 L-9.5 20 L-5.4 17 L-2.4 20.4 L0 8 Z" fill={deep} />
      <path d="M7 6 L9.5 20 L5.4 17 L2.4 20.4 L0 8 Z" fill={deep} />
      {PLEATS.map((a, i) => (
        <circle key={i} cx={Math.cos(a) * 10.4} cy={Math.sin(a) * 10.4} r="2.9" fill={i % 2 ? deep : ribbon} />
      ))}
      <circle r="10.6" fill={ribbon} />
      <circle r="8.6" fill={off ? "#cdbfa6" : CREAM} />
      {off ? null : CENTRES[id]}
    </svg>
  );
}

/** A line through whatever is not to be had. */
const STRUCK = (
  <>
    <path d="M-6.4 6.4 L6.4 -6.4" stroke="#3f2316" strokeWidth="4" strokeLinecap="round" />
    <path d="M-6.4 6.4 L6.4 -6.4" stroke="#e0523f" strokeWidth="1.8" strokeLinecap="round" />
  </>
);
const PLATES: Record<RuleId, ReactNode> = {
  lean: (
    <>
      <path d="M0 -6 Q-5 -2 -3.4 4.6 Q-1.8 6 0 6 Z" fill={STRAW} />
      <path d="M0 -6 Q5 -2 3.4 4.6 Q1.8 6 0 6 Z" fill="none" stroke={STRAW} strokeWidth="1" strokeDasharray="1.6 1.4" />
    </>
  ),
  swift: <path d="M-6 -3 H-2 M-7 0.4 H-2.6 M-6 3.8 H-2 M0.4 -4.4 L5.4 0.4 L0.4 5.2" fill="none" stroke="#f6a08e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
  keeps: (
    <>
      <path d="M-3 -0.6 V-2.8 A3 3 0 0 1 3 -2.8 V-0.6" fill="none" stroke={CREAM_DEEP} strokeWidth="1.9" />
      <rect x="-5" y="-1" width="10" height="7" rx="1.6" fill={CREAM_DEEP} />
      <circle cy="2.4" r="1.4" fill={INK} />
    </>
  ),
  pairs: (
    <>
      <g transform="translate(-3.6 -0.6) scale(0.72)">{CHICK}</g>
      <g transform="translate(2.6 1.6) scale(0.72)">{CHICK}</g>
    </>
  ),
  notricks: (
    <>
      <path d="M0 -6.6 L1.9 -2.2 L6.6 -1.8 L3 1.4 L4.1 6 L0 3.5 L-4.1 6 L-3 1.4 L-6.6 -1.8 L-1.9 -2.2 Z" fill={STRAW} />
      {STRUCK}
    </>
  ),
  nostop: (
    <>
      <path d="M-4.6 -5.4 H-1.4 V5.4 H-4.6 Z M1.4 -5.4 H4.6 V5.4 H1.4 Z" fill={CREAM_DEEP} />
      {STRUCK}
    </>
  ),
};

export function Plate({ id, size }: { id: RuleId; size: number }) {
  return (
    <svg className="plate" width={size} height={size} viewBox="-10 -10 20 20" aria-hidden="true">
      <rect x="-9.4" y="-9.4" width="18.8" height="18.8" rx="5" fill="#3f2316" stroke={CREAM_DEEP} strokeWidth="1.2" />
      {PLATES[id]}
    </svg>
  );
}

/** Names strung together: "this, that and the other". */
const list = (names: string[]): string => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : (names[0] ?? ""));
export const ruleNames = (rules: readonly RuleId[]): string => list(RULES.filter((r) => rules.includes(r.id)).map((r) => r.name));

/** What a yard has been won with, pinned to the corner of its picture on the title. */
export function Pinned({ medals, ruled }: { medals: readonly MedalId[]; ruled: readonly RuleId[] }) {
  const won = MEDALS.filter((m) => medals.includes(m.id));
  const label = `${won.length ? `Medals: ${list(won.map((m) => m.name))}.` : "No medals yet."}${ruled.length ? ` Won with ${ruleNames(ruled)}.` : ""}`;
  return (
    <span className="pinned" role="img" aria-label={label} title={label}>
      <span>
        {MEDALS.map((m) => (
          <Medal key={m.id} id={m.id} size={26} off={!medals.includes(m.id)} />
        ))}
      </span>
      {ruled.length > 0 && (
        <span>
          {RULES.filter((r) => ruled.includes(r.id)).map((r) => (
            <Plate key={r.id} id={r.id} size={24} />
          ))}
        </span>
      )}
    </span>
  );
}

/** The handicaps something is or was done under, as their plates, and what to say about them. */
export function Plates({ rules, says }: { rules: readonly RuleId[]; says: string }) {
  const label = `${says} ${ruleNames(rules)}`;
  return (
    <span className="pinned" role="img" aria-label={label} title={label}>
      <span>
        {RULES.filter((r) => rules.includes(r.id)).map((r) => (
          <Plate key={r.id} id={r.id} size={24} />
        ))}
      </span>
    </span>
  );
}

/** All the medals in a row on the end sheet, the new ones picked out. */
export function MedalRow({ medals, fresh }: { medals: readonly MedalId[]; fresh: readonly MedalId[] }) {
  return (
    <ul className="medal-row">
      {MEDALS.map((m) => {
        const won = medals.includes(m.id) || fresh.includes(m.id);
        const isNew = fresh.includes(m.id);
        return (
          <li key={m.id} className={isNew ? "new" : won ? "" : "off"} title={m.text} aria-label={`${m.name}: ${isNew ? "new" : won ? "won" : "not won yet"}. ${m.text}`}>
            <Medal id={m.id} size={48} off={!won} />
            <span>{m.name}</span>
            {isNew && <em>New</em>}
          </li>
        );
      })}
    </ul>
  );
}

/** Where the handicaps are switched on and off, for the yards started after that. */
export function Handicaps({ rules, onRules, onClose }: { rules: readonly RuleId[]; onRules(rules: RuleId[]): void; onClose(): void }) {
  return (
    <div className="sheet-back">
      <div className="sheet handicaps" role="dialog" aria-label="Handicaps">
        <h2>Handicaps</h2>
        <p>For when a yard has got too easy. They apply to every yard or season you start.</p>
        <div className="rules">
          {RULES.map((r) => {
            const on = rules.includes(r.id);
            return (
              <button key={r.id} className={`rule${on ? " on" : ""}`} aria-pressed={on} onClick={() => onRules(on ? rules.filter((id) => id !== r.id) : [...rules, r.id])}>
                <Plate id={r.id} size={44} />
                <span>
                  <b>{r.name}</b>
                  {r.text}
                </span>
                <em>{on ? "On" : "Off"}</em>
              </button>
            );
          })}
        </div>
        <button className="big" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}
