# 🐔 Fowl Lines

A farmyard tower defence in the style of Bloons TD. Foxes, moles, hawks, a raccoon who carries off birds, a rat king and plenty more follow a winding path to the henhouse, and you spend corn to line it with chickens, a goose and an owl. Playable by touch or mouse.

There are seven yards of thirty rounds, each with its own raiders:

| Yard | |
| --- | --- |
| Long Meadow | Easy |
| Mill Pond | Medium. Mostly flyers |
| Old Orchard | Medium. Trees get in the way of throws |
| The Ford | Medium. The river floods every fourth round |
| Winter Yard | Hard. Raiders slide on ice, and braziers melt it |
| Short Cut | Hard |
| Two Gaps | Hard. Two ways in |

Every fifth round there is a market, with one of three perks to pick. Some rounds have fog, a full moon or a corn cart, and some birds are best friends.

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
| `src/game` | The rules, with no drawing or sound. `engine.ts` moves a game on a tick; `flock.ts`, `raiders.ts`, `yards.ts` and `rounds.ts` are the numbers to tune, and `mischief.ts` is what the stoat, the skunk and the sow get up to; `raccoon.ts` and `ratking.ts` see to those two; `plans.ts` is what each yard makes of the rounds, and `setpieces.ts` and `cart.ts` are the fog, the full moon and the corn cart; `trees.ts`, `river.ts` and `frost.ts` are what is odd about the orchard, the ford and the winter yard; `sorties.ts` is the goose and the owl when they leave their nests; `market.ts` is the perks, and every price; `friends.ts` is who is best friends with whom |
| `src/render` | Drawing on the canvas. `scene.ts` draws a frame, `sprites.ts` keeps poses that have been drawn |
| `src/audio` | Sound effects, and the music: `tunes.ts` is what is played, `instruments.ts` is who plays it |
| `src/ui` | The React side: the title, the shop, the panels and `GameScreen.tsx`, which runs the loop |
