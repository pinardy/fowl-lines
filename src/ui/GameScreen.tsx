import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { Bird, FlockId, Game, GameEvent, MedalId, PerkId } from "../game/types";
import { ABILITIES, heldBack, tricksIn } from "../game/abilities";
import { canMove, setAim, upgrade } from "../game/birds";
import { canLight } from "../game/braziers";
import { isTrying } from "../game/dared";
import { takeDare } from "../game/dares";
import { dogOf } from "../game/dog";
import { playOn, sendEarly, sendRound } from "../game/engine";
import { newField } from "../game/fencing";
import { newGame } from "../game/fresh";
import { swing } from "../game/gate";
import { goldIs } from "../game/golden";
import { relieve } from "../game/cuckoo";
import { inDark } from "../game/ground";
import { onHay } from "../game/hay";
import { sit } from "../game/hatch";
import { halved } from "../game/honours";
import { birdCost, canBuy, pricesIn, takePerk } from "../game/market";
import { ownRound, payIn } from "../game/legs";
import { toGo } from "../game/mischief";
import { earlyCorn, headsLeft, latestRound, whyNotEarly } from "../game/overlap";
import { RAIDERS } from "../game/raiders";
import { atRisk, onBank } from "../game/river";
import { headsIn, kindsIn } from "../game/rounds";
import { warningKey, warnings } from "../game/scout";
import { isOver, newSeason, nextLeg } from "../game/season";
import { isRush } from "../game/rush";
import { setPieceOf } from "../game/setpieces";
import { newRush } from "../game/showground";
import { hasWicket, swingWicket } from "../game/wicket";
import { windIn, windOf } from "../game/wind";
import { birdOf, raiderOf, withRiders } from "../game/state";
import { useAbility, useKind } from "../game/tricks";
import { YARDS } from "../game/yards";
import { holdMusic, setEnergy, startMusic } from "../audio/music";
import { setMuted, unlockAudio } from "../audio/sounds";
import { CREAM } from "../palette";
import { Particles } from "../render/particles";
import { HIM } from "../render/scarecrow";
import { useAlarm } from "./alarm";
import { BirdPanel } from "./BirdPanel";
import { DogButton } from "./Bramble";
import { BrazierPanel, FIRE } from "./Brazier";
import { useRobbed } from "./CornChip";
import { FenceButton, useFences } from "./Fences";
import { Tray, WicketButton } from "./Tray";
import { CuckooEggs } from "./CuckooEggs";
import { GateButton } from "./Gate";
import { Hatched, type Newcomer } from "./Clutch";
import { DareCall, DareCard, useLook, type Outcome } from "./Dare";
import { hintFor } from "./hints";
import { HowTo } from "./HowTo";
import { MarketSheet } from "./Market";
import { hear, sound } from "./noises";
import { tapped } from "./Pair";
import { RaiderPanel } from "./RaiderPanel";
import { STRAWMAN, ScarecrowPanel } from "./Scarecrow";
import { Scout } from "./Scout";
import { GuestButton, LegSheet, SeasonSheet } from "./Season";
import { Send } from "./Send";
import { EndSheet, PauseSheet } from "./Sheets";
import { Shop, affordable, crowded } from "./Shop";
import { copyGame, freshSeed, isRecord, furthest, live, record, slotOf, type Change, type Store } from "./store";
import { Banner, TopBar, type Calling } from "./TopBar";
import { Tricks } from "./Tricks";
import { UndoButton, useUndo } from "./Undo";
import { useHand } from "./useHand";
import { useKeys } from "./useKeys";
import { useLatest } from "./useLatest";
import { TOP_SPEED, useLoop } from "./useLoop";
import { isSmall, useFit } from "./stage";
import { useSame } from "./useSame";
import { ARMED, TOO_SOON } from "./useTwice";

/** The wait after a round before the N key will send another, in milliseconds. */
const KEY_WAIT = 600;
/** How long the banner stays up, and how long a round waits before it sends itself. */
const BANNER = 2200;
const BREATHER = 900;
/** And if there is a dare to think about. */
const PONDER = 3000;

type Sheet = "market" | "pause" | "how" | "won" | "lost" | null;

/** What is up as a game comes on: whatever was, if it is one to carry on with. */
function firstSheet(g: Game, shown: boolean): Sheet {
  if (g.phase === "wave") return "pause";
  if (g.phase === "won") return "won";
  if (!shown) return "how";
  return g.offer.length ? "market" : null;
}

/** Whether there is a boss in any of the rounds that are out. */
function bossAbout(g: Game): boolean {
  if (g.phase === "wave") for (let round = g.round + 1; round <= latestRound(g); round++) if (kindsIn(g.map, ownRound(g, round)).some((kind) => RAIDERS[kind].boss)) return true;
  return false;
}

/** Does something `ms` after `on` comes to be something, unless it changes first. `then` has to stay the same. */
function useAfter(on: unknown, ms: number, then: () => void) {
  useEffect(() => {
    if (!on) return;
    const timer = window.setTimeout(then, ms);
    return () => window.clearTimeout(timer);
  }, [on, ms, then]);
}

interface Props {
  first: Game;
  store: Store;
  onStore: Change;
  onQuit(): void;
}

/** A yard being played. The game itself is kept in a ref and moved on every frame; React only draws what is round it. */
export function GameScreen({ first, store, onStore, onQuit }: Props) {
  const game = useRef(first);
  const canvas = useRef<HTMLCanvasElement>(null);
  const particles = useRef(new Particles());
  const [, redraw] = useReducer((n) => n + 1, 0);
  const [selected, setSelected] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [auto, setAuto] = useState(false);
  // Stopped by the player, to look round it. There is only something to stop during a round.
  const [stopped, setStopped] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(() => firstSheet(first, store.shown));
  const [read, setRead] = useState<ReadonlySet<string>>(new Set<string>());
  const [hovered, setHovered] = useState<FlockId | null>(null);
  const [trying, setTrying] = useState<number | null>(null);
  const [banner, setBanner] = useState<Calling | null>(null);
  const [born, setBorn] = useState<Newcomer | null>(null);
  const [dared, setDared] = useState<Outcome | null>(null);
  const small = isSmall(useFit().current);
  const [armed, setArmed] = useState(false);
  const armedAt = useRef(0);
  const sentAt = useRef(0);
  // The medals this yard had when the game began, and the ones it has won since.
  const had = useRef(store.medals[first.map]);
  // The furthest round it had been held to.
  const before = useRef(furthest(store, first));
  const [fresh, setFresh] = useState<readonly MedalId[]>([]);
  const now = useLatest({ auto, sheet, store, onStore, read });
  const g = game.current;
  // One of the handicaps: the menu still stops it, but then there is no yard to be seen.
  const unstopped = g.rules.includes("nostop");
  const frozen = stopped && g.phase === "wave" && !unstopped;
  const { gone, sellAny, undo } = useUndo(g);

  const fences = useFences({ game, particles, begin: !first.round && !first.fences.length, onChange: redraw });
  const { placing, sending, moving, pointer, hold, pickUp, pressCard, pressGuest, pressDog, callDog, onYard } = useHand({
    game,
    particles,
    speed: frozen ? 0 : speed,
    onHold() {
      setSelected(0);
      fences.set(false);
    },
    onTap(id) {
      const who = tapped(game.current, id, selected);
      if (who && who !== selected) sound("tap");
      setSelected(who);
    },
    onChange: redraw,
  });

  // Writes the game down: after every round, and when the page is left.
  const keep = useCallback(() => {
    const g = game.current;
    const slot = slotOf(g);
    now.current.onStore((s) => ({ ...(slot && { [slot]: g.phase === "lost" || isOver(g) || (isRush(g) && g.phase === "won") ? null : copyGame(g) }), ...record(s, g) }));
  }, [now]);
  useEffect(() => {
    live.game = () => (game.current.phase === "lost" ? null : copyGame(game.current));
    const onHide = () => document.visibilityState === "hidden" && keep();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", keep);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", keep);
      live.game = null;
    };
  }, [keep]);

  // Sends the next round by itself, a moment after the last, if that is what is wanted and nothing is waiting on the player.
  const autoSend = (g: Game) =>
    window.setTimeout(() => {
      const { auto, sheet, store, read } = now.current;
      if (game.current !== g || !canvas.current || g.phase !== "build" || !auto || sheet) return;
      if (g.offer.length || atRisk(g).length || warnings(g, store.met, read).some((w) => w.wait)) return;
      if (sendRound(g)) redraw();
    }, g.dare ? PONDER : BREATHER);

  // The last there was, as one that has been held is gone from the game before there is time to say so.
  const daring = useRef(g.dare);
  if (g.dare && g.phase === "wave") daring.current = g.dare;
  const [alarm, raise] = useAlarm();
  const [robbed, tellCorn] = useRobbed();
  const onEvent = (e: GameEvent) => {
    const g = game.current;
    hear(e);
    raise(e);
    tellCorn(e);
    switch (e.t) {
      case "round": {
        setBanner({ n: e.n, boss: e.boss, early: e.early });
        setArmed(false);
        // It was said while there was quiet to read it in.
        if (g.round > 0 && !store.gilded && goldIs(g) === "home") onStore(() => ({ gilded: true }));
        sentAt.current = performance.now();
        const strange = kindsIn(g.map, ownRound(g, e.n)).filter((kind) => !store.met.includes(kind));
        if (strange.length) onStore((s) => ({ met: [...new Set([...s.met, ...strange])] }));
        break;
      }
      case "held":
        keep();
        if (auto && g.phase === "build") autoSend(g);
        break;
      case "market":
        // Not on top of another sheet. The button by the counters is there until something is picked.
        if (sheet && sheet !== "market") break;
        sound("bell3");
        hold(null);
        setSheet("market");
        break;
      case "hatched":
        setBorn(e);
        break;
      case "dared":
        if (daring.current) setDared({ dare: daring.current, won: e.won, n: e.n });
        break;
      case "won":
        setFresh(g.medals.filter((id) => !had.current.includes(id)));
        keep();
        setSheet("won");
        break;
      case "lost":
        keep();
        setSheet("lost");
    }
  };
  useLoop({ game, canvas, particles, pointer, sheet, frozen, speed, selected, placing, moving, sending, pen: fences.on ? fences.pen : null, trying, onEvent, onChange: redraw });

  useEffect(() => {
    if (selected && selected !== HIM && ![...withRiders(g.towers), ...g.braziers, ...g.raiders].some((b) => b.id === selected)) setSelected(0);
  });
  const greeted = useCallback(() => setBorn(null), []);
  useAfter(banner, BANNER, useCallback(() => setBanner(null), []));
  useAfter(sheet ? null : dared, BANNER, useCallback(() => setDared(null), []));
  useAfter(armed, ARMED, useCallback(() => setArmed(false), []));

  const busy = g.phase === "wave";
  // The bosses have a tune of their own.
  const tune = bossAbout(g) ? "boss" : YARDS[g.map].time;
  useEffect(() => setMuted(store.muted), [store.muted]);
  const sentDog = !!dogOf(g)?.trips;
  useEffect(() => {
    if (sentDog) onStore((s) => (s.herded ? {} : { herded: true }));
  }, [sentDog, onStore]);
  useEffect(() => startMusic(tune), [tune]);
  useEffect(() => setEnergy(busy ? 1 : 0), [busy]);
  const hushed = frozen || (sheet !== null && sheet !== "how" && sheet !== "market");
  useEffect(() => {
    holdMusic(hushed);
    return () => holdMusic(false);
  }, [hushed]);

  // The shop and the buttons below it are only drawn again when they change, so what is given to those stays the same.
  const send = useCallback(() => {
    unlockAudio();
    if (sendRound(game.current)) redraw();
  }, []);
  const early = useCallback(() => {
    setArmed(false);
    if (sendEarly(game.current)) {
      // Nobody calls a round to look at it standing still.
      setStopped(false);
      redraw();
    } else sound("tick");
  }, []);
  // The first tap asks, and the second one sends. Two in a twitch only count as one.
  const tapEarly = useCallback(() => {
    unlockAudio();
    const time = performance.now();
    if (armed) {
      if (time - armedAt.current >= TOO_SOON) early();
      return;
    }
    sound("tick");
    armedAt.current = time;
    setArmed(true);
  }, [armed, early]);
  const faster = useCallback(() => {
    sound("tick");
    setSpeed((s) => (s >= TOP_SPEED ? 1 : s + 1));
  }, []);
  const toggleAuto = useCallback(() => setAuto((a) => !a), []);

  const sellBird = (id: number) => {
    if (!sellAny(id)) return;
    sound("crate");
    setSelected(0);
    redraw();
  };
  const undoSale = () => {
    const back = undo();
    if (!back) return;
    sound("pick");
    particles.current.dust(back.x, back.y, "#e9d9b8", 7);
    // With her panel open again, as it was, unless something else has been picked or taken in hand since.
    if (!selected && !placing) setSelected(back.id);
    redraw();
  };
  // Whether it was done or not, there is something to say: if she was ready, that there was nobody in reach.
  const trickDone = (done: boolean, bird: Bird | undefined) => {
    // A trick is over in seconds, so it starts the yard again.
    if (done) setStopped(false);
    else {
      sound("tick");
      if (bird && !heldBack(g, bird)) particles.current.word(bird.x, bird.y - 62, "Nobody in reach", CREAM, 17);
    }
    redraw();
  };
  const doKind = (kind: FlockId) =>
    trickDone(
      useKind(g, kind),
      withRiders(g.towers).find((b) => b.kind === kind && !heldBack(g, b)),
    );
  const pickPerk = (id: PerkId) => {
    if (!takePerk(g, id)) return;
    sound("pick");
    // The next stall, if two were owed, comes up as this one goes.
    setSheet(null);
    keep();
    autoSend(g);
    redraw();
  };
  /** Puts another game on the screen in place of this one. */
  const begin = (next: Game) => {
    game.current = next;
    particles.current = new Particles();
    had.current = store.medals[next.map];
    // A season is all one game, for a record.
    if (!next.season?.leg) before.current = furthest(store, next);
    setFresh([]);
    setBorn(null);
    setDared(null);
    setArmed(false);
    hold(null);
    fences.set(true);
    setSelected(0);
    setSheet(null);
    setStopped(false);
    setRead(new Set());
    keep();
    redraw();
  };
  const tapDare = () => {
    unlockAudio();
    // It has to be read before it can be taken.
    if (!open && g.dare?.state === "open") {
      sound("tap");
      return look(true);
    }
    if (!takeDare(g)) return;
    look(false);
    sound(g.dare?.state === "taken" ? "pick" : "tick");
    redraw();
  };
  // While the yard is stopped the gate goes over at once, and nobody goes by it until time moves.
  const swingGate = () => {
    unlockAudio();
    if ((g.gate && !swing(g)) || (hasWicket(g) && !swingWicket(g))) sound("tick");
    redraw();
  };
  // Nor does a cuckoo's egg wait for time to move.
  const takeEgg = (id: number) => {
    unlockAudio();
    relieve(g, id);
    redraw();
  };
  const restart = () => begin(g.season ? newSeason(g.rules, freshSeed()) : g.way === "field" ? newField(g.rules, freshSeed()) : g.way === "rush" ? newRush(g.rules, freshSeed()) : newGame(g.map, g.rules, freshSeed()));
  const freeze = () => {
    unlockAudio();
    if (unstopped) return setSheet("pause");
    sound("tap");
    setStopped(!frozen);
  };
  // Carrying on means just that, stopped or not. Escape only shuts the menu.
  const resume = () => {
    setSheet(null);
    setStopped(false);
  };
  const leave = () => {
    keep();
    onQuit();
  };

  useKeys({
    sheet: sheet !== null,
    onEscape() {
      if (sheet === "won" || sheet === "lost") return;
      if (sheet) setSheet(null);
      else if (placing || sending) hold(null);
      else if (fences.on) fences.set(false);
      else if (selected) setSelected(0);
      else setSheet("pause");
    },
    onGo: () => (g.phase === "build" ? send() : freeze()),
    onNext() {
      if (g.phase === "build") send();
      else if (performance.now() - sentAt.current >= KEY_WAIT) early();
    },
    onFaster: faster,
    onSell: () => selected && sellBird(selected),
    onUndo: undoSale,
    onBrazier: () => canLight(g) && hold(placing === FIRE ? null : FIRE),
    onGate: swingGate,
    onDog: callDog,
    onCard: (kind) => canBuy(g, kind) && hold(placing === kind ? null : kind),
    onTrick: (kind) => ABILITIES[kind] && busy && doKind(kind),
  });

  const last = latestRound(g);
  // While the player makes up their mind about the next round, that is the one to show.
  const ahead = !busy || armed;
  const own = ownRound(g, last + 1);
  const heads = useSame(ahead ? headsIn(g.map, own) : headsLeft(g));
  const chosen = birdOf(g, selected);
  const fire = g.braziers.find((z) => z.id === selected);
  const quarry = raiderOf(g, selected);
  const straw = selected === HIM && g.scarecrow;
  const keeps = g.rules.includes("keeps");
  const full = crowded(g);
  const afford = affordable(g) & ~full;
  const coming = !sheet && !placing && !sending && !fences.on && !born && (g.phase === "build" || (busy && auto)) ? warnings(g, store.met, read) : [];
  const tricks = busy && !placing && !sending ? tricksIn(g) : [];
  const hint = sheet || sending ? "" : hintFor(g, { placing, moving: moving > 0, fencing: fences.on && fences.tool, hovered, armed, auto, gilded: store.gilded, met: store.met, picked: chosen, sentDog: store.herded });
  const [open, look] = useLook(g, small, !!hint, !sheet && !placing && !born && !coming.length, !!placing || fences.on);
  return (
    <div className={`game${unstopped && busy ? " unseen" : ""}`}>
      <canvas ref={canvas} className={`field${placing || sending || fences.on ? " carrying" : ""}`} {...(fences.on ? fences.onYard : onYard)} />
      {frozen && <div className="frost" />}
      {!placing && !sending && <CuckooEggs g={g} onTap={takeEgg} />}
      <TopBar g={g} store={store} onStore={onStore} alarm={alarm} robbed={robbed} lit={placing === FIRE} onPress={pressCard} frozen={frozen} onMarket={() => setSheet("market")} onFreeze={freeze} onMenu={() => setSheet("pause")}>
        <FenceButton
          g={g}
          on={fences.on}
          onTurn={(on) => {
            unlockAudio();
            sound("tap");
            hold(null);
            setSelected(0);
            fences.set(on);
          }}
        />
      </TopBar>
      {banner && <Banner key={banner.n} map={g.map} own={ownRound(g, banner.n)} {...banner} />}
      {coming.length > 0 && !open && (
        <Scout
          // One at a time when there are birds to be got off the river's bank, or they cannot be seen for cards.
          warnings={atRisk(g).length ? coming.slice(0, 1) : coming}
          costOf={(kind) => birdCost(g, kind)}
          afford={afford}
          rush={isRush(g)}
          holding={auto && !busy && coming.some((w) => w.wait)}
          onRead={(w) => setRead((old) => new Set(old).add(warningKey(w)))}
          onPress={pressCard}
        />
      )}
      {g.dare && g.phase === "build" && !sheet && !placing && !born && (
        <DareCard g={g} open={open} small={small} hint={!!hint} keep={gone ? ["bird" in gone ? gone.bird : gone.fire] : []} onTap={tapDare} />
      )}
      {dared && !sheet && <DareCall key={`${dared.won}`} map={g.map} end={dared} />}
      {g.guest && !placing && !sheet && <GuestButton kind={g.guest.kind} high={!!hint} onPress={pressGuest} />}
      {born && !sheet && <Hatched who={born} onDone={greeted} />}
      {hint && <div className={`hint${tricks.length ? " beside" : ""}`}>{hint}</div>}
      {tricks.length > 0 && <Tricks tricks={tricks} spared={isTrying(g, "tricks")} onUse={doKind} />}
      {!placing && !fences.on && !sheet && <DogButton g={g} held={sending} onPress={pressDog} />}
      {!placing && !sending && <GateButton g={g} onSwing={swingGate} />}
      {!placing && !sending && !fences.on && <WicketButton g={g} onSwing={swingGate} />}
      {gone && !placing && <UndoButton map={g.map} gone={gone} onUndo={undoSale} />}
      <aside className={`side${fences.on || chosen || fire || quarry || straw ? " picked" : ""}`}>
        {fences.on ? (
          <Tray g={g} tool={fences.tool} onTile={fences.onTile} onDone={() => fences.set(false)} />
        ) : chosen ? (
          <BirdPanel
            g={g}
            t={chosen}
            dark={inDark(g, chosen)}
            hay={onHay(g, chosen)}
            bank={onBank(g.map, chosen)}
            corn={g.corn}
            keeps={keeps}
            onClose={() => setSelected(0)}
            onPick={setSelected}
            onUpgrade={(id, path) => {
              if (!upgrade(g, id, path)) sound("tick");
              redraw();
            }}
            onTry={setTrying}
            onAim={(id, aim) => {
              sound("tick");
              setAim(g, id, aim);
              redraw();
            }}
            onSell={sellBird}
            onMove={canMove(g, chosen) ? pickUp : undefined}
            onTrick={(id) => trickDone(useAbility(g, id), birdOf(g, id))}
            onSit={(id) => sit(g, id) && redraw()}
          />
        ) : fire ? (
          <BrazierPanel keeps={keeps} onClose={() => setSelected(0)} onTake={() => sellBird(fire.id)} />
        ) : quarry ? (
          <RaiderPanel g={g} r={quarry} onClose={() => setSelected(0)} />
        ) : straw ? (
          <ScarecrowPanel g={g} him={straw} onClose={() => setSelected(0)} onMove={() => hold(STRAWMAN)} />
        ) : (
          <Shop prices={pricesIn(g)} afford={afford} full={full} placing={placing === FIRE || placing === STRAWMAN ? null : placing} onPress={pressCard} onHover={setHovered} />
        )}
        <Send
          coming={setPieceOf(g.map, own)}
          wind={ahead ? windIn(g.map, own) : windOf(g)}
          last={last}
          heads={heads}
          phase={g.phase}
          left={toGo(g)}
          pay={halved(g, payIn(g, last + 1))}
          early={busy ? earlyCorn(g) : 0}
          whyNot={whyNotEarly(g)}
          armed={armed && busy}
          speed={speed}
          auto={auto}
          onSend={send}
          onEarly={tapEarly}
          onSpeed={faster}
          onAuto={toggleAuto}
        />
      </aside>
      {sheet === "market" && g.offer.length > 0 && <MarketSheet key={g.perks.length} g={g} onPick={pickPerk} onAside={() => setSheet(null)} />}
      {sheet === "pause" && <PauseSheet g={g} onResume={resume} onRestart={restart} onHow={() => setSheet("how")} onQuit={leave} />}
      {sheet === "how" && (
        <HowTo
          onClose={() => {
            if (!store.shown) onStore(() => ({ shown: true }));
            setSheet(null);
          }}
        />
      )}
      {sheet === "won" && g.season && !isOver(g) && <LegSheet g={g} onGo={(id) => begin(nextLeg(g, id, freshSeed()))} onQuit={leave} />}
      {g.season && (sheet === "lost" || isOver(g)) && <SeasonSheet g={g} best={store.season.best} before={before.current} onAgain={restart} onQuit={leave} />}
      {!g.season && (sheet === "won" || sheet === "lost") && (
        <EndSheet
          g={g}
          won={sheet === "won"}
          best={furthest(store, g)}
          record={isRecord(before.current, g)}
          medals={store.medals[g.map] ?? []}
          fresh={fresh}
          onAgain={restart}
          onQuit={leave}
          onOnward={() => {
            playOn(g);
            setSheet(null);
            redraw();
          }}
        />
      )}
    </div>
  );
}
