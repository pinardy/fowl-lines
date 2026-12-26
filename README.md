# 🐔 Fowl Lines

A farmyard tower defence in the style of Bloons TD. Foxes, moles, hawks, a raccoon who carries off birds, a rat king and plenty more follow a winding path to the henhouse, and you spend corn to line it with chickens, a goose, an owl, a turkey, a wren who rides on the others and a peacock raiders stop to stare at. Playable by touch or mouse.

There are thirteen yards of thirty rounds, each with its own raiders and its own last boss:

| Yard | |
| --- | --- |
| Long Meadow | Easy |
| Mill Pond | Medium. Mostly flyers |
| Old Orchard | Medium. Trees get in the way of throws |
| The Ford | Medium. The river floods every fourth round |
| Crossroads | Medium. A gate sends raiders the long way or the short way, until it wears out |
| Kitchen Garden | Medium. Vegetable beds pay corn after each round, but raiders stop to eat them |
| The Railway | Medium. A train knocks raiders off the crossings, to a timetable |
| The Barn | Medium. Some raiders go along the beams, out of reach of half the flock |
| Winter Yard | Hard. Raiders slide on ice, and braziers melt it |
| Windmill Hill | Hard. The wind turns every round, and carries throws with it |
| Short Cut | Hard |
| Two Gaps | Hard. Two ways in |
| The Island | Hard. Raiders row ashore on one of three beaches, a different one each round |

The long season plays nine of them in a row, ten rounds in each, with your eggs and one bird coming along. There are also two books of puzzles, an open field where your fences make the path, with ponds, mud, hay and a gate to put in it, a night of being the fox, a rush of all twelve bosses one after another, and a game for two players on one phone, who hold a yard together, each with birds and corn of their own, or take turns to raid each other's flock. Before some rounds there is a dare, for more corn.

An open field can be sent to a friend as a short code, or as a link where the page has an address, for them to play the same path and try to hold it for longer. What a code says, and why the way one is read must never change, is in `src/game/swap.ts`.

Every fifth round there is a market, with one of three perks to pick. Some rounds have fog, a full moon, a corn cart or a lost chick to be seen home, and some birds are best friends. One egg is golden, and pays a little corn after every round until a thief gets away with it. An egg can be put under a hen to hatch a free bird, birds get quicker as they see raiders off, and each yard has a scarecrow, who can be moved between rounds. Bramble the sheepdog can be sent to herd raiders back down the path.

Whoever holds a yard to the end keeps something its last boss left behind, and one of these can be brought along to any later yard, season, open field or rush. `src/game/trophies.ts` has all that they do. In some rounds a fox comes dressed as a hen, and the birds take no notice of him until he is tapped.

## Running it

```sh
npm install
npm run dev
npm test
npm run build      # typechecks, then writes dist/
```

`npm run build` writes three copies of the game:

- `dist/index.html`, with the manifest, icons and service worker beside it, for a normal host
- `dist/standalone.html`, one file with everything inside it
- `dist/share.html`, for publishing as a shared page, with the font from Google Fonts and no manifest

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/game` | The rules, with no drawing or sound. `flock.ts`, `raiders.ts`, `yards.ts`, `rounds.ts` and `plans.ts` are the numbers to tune. `engine.ts` moves a game on a tick, and says at the top how the rest fit together: `march.ts` is the raiders' turn and `turns.ts` the birds', `blows.ts` and `shots.ts` are what is done to a raider, and `birds.ts`, `braziers.ts`, `moving.ts` (the scarecrow) and `market.ts` are what the player does. A new field for a bird or a raider gets its starting value in `fresh.ts`, which old saved games are mended from too. Most of the odd ones have a file to themselves: `bosses.ts` (and `heron.ts`, `moth.ts`, `lynx.ts`, `boar.ts`, `beaver.ts`, `whitewolf.ts`, `queenie.ts`, `billhook.ts`, `burdock.ts`, `gale.ts`, `stoker.ts` and `barnacle.ts`, the last bosses of their yards; `strays.ts` says where those who leave the path go), `mischief.ts` (the stoat, the skunk and the sow), `raccoon.ts`, `ratking.ts`, `hedgehog.ts`, `rook.ts`, `ferret.ts`, `goat.ts`, `cuckoo.ts`, `newcomers.ts` (when those three come), `sorties.ts` (the goose and the owl), `pumpkins.ts` (the turkey), `wren.ts`, `peacock.ts`, `trees.ts`, `river.ts`, `frost.ts`, `loft.ts` (the beams in the barn), `fork.ts` and `gate.ts` (the crossroads), `beds.ts` and `supper.ts` (the vegetables), `railway.ts` and `train.ts` (the railway), `sea.ts` (the island), `hatch.ts` (an egg under a hen), `golden.ts` (the golden egg), `hands.ts` (the stars a bird earns), `scarecrow.ts`, `storm.ts` and `lightning.ts` (which strikes him), `dog.ts` (the sheepdog), `dares.ts` (more corn for a harder round), `chick.ts` (the lost chick), `disguise.ts` (a raider dressed as a hen), `openfield.ts`, `fencing.ts`, `kit.ts` and `wicket.ts` (the open field), `rush.ts` (the boss rush). `season.ts` is the long season and `legs.ts` how each yard is cut down to ten rounds for it, so a yard's own tables are asked about `ownRound(g, n)` and never about `g.round`. `puzzles.ts` and `puzzles2.ts` have the puzzles, `puzzling.ts` how one is set up, and their tests the answers. `fox.ts` is a night as the fox, and `foxflock.ts` the flock he is up against. `duel.ts` is two players against each other, and `team.ts` two on the same side, whose corn is in `purse.ts`. `testing.ts` is what the tests share |
| `src/render` | Drawing on the canvas. `scene.ts` draws a frame, `field.ts`, `winter.ts` and `barn.ts` paint the yards from what is in `scenery.ts`, and `sprites.ts` keeps poses that have been drawn |
| `src/audio` | Sound effects, and the music: `tunes.ts` is what is played, `instruments.ts` is who plays it |
| `src/ui` | The React side: the title, the shop, the panels and `GameScreen.tsx`, which puts a yard being played together from `useLoop.ts`, `useHand.ts` (what is being put down), `useKeys.ts`, `Freeze.tsx` (stopping the yard), `Undo.tsx`, `hints.ts` and `noises.ts` (what sounds like what). `FoxNight.tsx` is the same for a night as the fox, and `DuelGame.tsx` for two players against each other. Two on the same side play on `GameScreen.tsx`, with what is in `Team.tsx`. `seats.ts` says where the trick buttons go |
| `src/styles` | How it looks, one file for each part of the screen |
