# 🐔 Fowl Lines

A farmyard tower defence in the style of Bloons TD. Foxes, weasels, moles, hawks, an egg thief, a skunk, a sow with her piglets and two bosses follow a winding path to the henhouse, and you spend corn to line it with chickens. Four yards of thirty rounds, playable by touch or mouse.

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
| `src/game` | The rules, with no drawing or sound. `engine.ts` moves a game on a tick; `flock.ts`, `raiders.ts`, `yards.ts` and `rounds.ts` are the numbers to tune, and `mischief.ts` is what the stoat, the skunk and the sow get up to; `raccoon.ts` and `ratking.ts` see to those two; `plans.ts` is what each yard makes of the rounds, and `setpieces.ts` and `cart.ts` are the fog, the full moon and the corn cart |
| `src/render` | Drawing on the canvas. `scene.ts` draws a frame, `sprites.ts` keeps poses that have been drawn |
| `src/audio` | Sound effects, and the music: `tunes.ts` is what is played, `instruments.ts` is who plays it |
| `src/ui` | The React side: the title, the shop, the panels and `GameScreen.tsx`, which runs the loop |
