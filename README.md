# apartment-designer

Walk through a furnished living room in 3D, and change its style, colors and furniture.

![A living room in 3D in the afternoon sun: a beige sofa, an oval oak table, a paper lamp and an armchair on a ribbed rug](docs/room.webp)

It's early, and it's one room on purpose. Once this room works well, it grows to whole apartments, from their floor plan.

## What works now

- **Walk in.** Drag to look, and tap the floor to walk there. With a mouse, drag with the right button to slide sideways, forward or back.
  The arrow keys and WASD walk too. Walls and furniture stop you. Pinch or scroll to zoom.
- **Eight styles:** Japandi, mid-century, Scandinavian, coastal, Mediterranean, boho, industrial and moody. Each changes the walls, the floor, the
  furniture's colors and the picture on the wall. The light changes too: a clear morning for coastal, strong noon sun for Mediterranean, a golden
  hour for boho, a gray day for industrial and an evening by lamplight for moody.
- **Colors** for the walls, the sofa, the wood and the pillows, on top of a style. New walls change the
  light in the whole room, which is measured again in the background.
- **Tap a piece** to see its name and size. The list behind the room's name has every piece too.
- **Ask for a change.** On the Claude page, type what you want, like "make it cozier" or "move the lamp to the window", and Claude moves,
  turns, resizes, recolors, adds or takes out furniture, or changes the colors or style. For something big, like an L-shaped sofa,
  other pieces move to make room, and Claude says which. Everything has to fit, with the front door opening and room to walk. If nothing
  works, Claude says what would. Colors you set stay when you ask for something else, also when you try another style in the chat.
- **Add a setup.** Behind the room's name are four that are ready: a PC setup, a coffee station, a bar cart and a reading nook. Each finds its own
  place, and other pieces move to make room. The PC setup takes the desk's place, and the nook goes to the window. No Claude needed.
- **Ask for anything else,** like a fish tank or a piano. On the Claude page, Claude builds it from simple parts at a real size, in the style's
  wood, fabric and metal, and finds a place for it. Tap it and type what looks wrong to change it.
- **Add your own furniture.** On the Claude page, open the list behind the room's name, choose a picture of a piece and type its width, depth and
  height. Claude rebuilds it from simple parts at exactly that size, and other pieces move to make room, or it takes the place of one you
  choose. Tap it to turn it, take it out, or type what looks wrong, and Claude changes that. It's a likeness and not a copy: small details get lost.
- **"The table"** is the piece you tapped, talked about last or have in view. When that could still be two, Claude asks.
- **The chat panel** shows only your latest request and its answer, and lets a little of the room through. It folds down into the box at the bottom, which then shows when Claude is done.
  On a phone, swipe it down, like the other panels that open from the bottom.
- **Undo** is in the panel, and next to the box when it's folded. The list of changes, like "Clay walls" or "L-shaped sofa", opens from
  there too, and each one can be taken back while the rest stays. If something else stands there now, pieces move to make it fit.
- **Your own copy.** All of this changes only your copy, kept in your browser. Undo goes back up to 20 changes, and Start over brings back
  the room as it was. **Copy my apartment** gives a code, or a link on the demo, that opens the same room on another device.

## What's next

- **More rooms,** then a whole apartment from its floor plan and one length you know, and saved apartments.

## Two versions, one file

`npm run build` makes one page, `dist/index.html`, with everything inside it. The same file is both versions:

| | Demo page | Claude page |
| --- | --- | --- |
| Where | [GitHub Pages](https://chasechipres.github.io/apartment-designer/) | [A page inside Claude](https://claude.ai/artifact/EDEtEeDN8fmFXZS6FXjPkv) |
| Sign-in | None | Claude |
| Asking for a change | Not there, since it has no Claude | Claude, on the visitor's own plan |
| Adding a setup | A button for each | A button for each, or ask in the chat |
| Adding your own furniture | Not there, but a code with such a piece opens, and it can be turned and taken out | Claude, on the visitor's own plan |

The demo goes out by itself: every push to `main` runs the tests and publishes the page, once Pages is on (Settings > Pages > Source:
GitHub Actions). Until then that workflow skips itself.

A merge that changes what visitors see also updates the Claude page, at the same link and with the same sharing. To catch an old one,
every build has a short name. The page shows it in Settings, and `page.json` says which one it should be:

```bash
npm run page                  # builds the page and writes its name to page.json; the tests fail if you forget
npm run page:check 1a2b3c4d   # is this, from the live page's Settings, the right one?
```

`uses` in `page.json` is what the page asks of Claude: answers to what people type, also about a picture, and no Comment button. Commenting takes the left click, so
with that button on, a left drag didn't turn the view.

## What you need to run it

A recent browser. It draws with **WebGPU** where the browser has it, and with **WebGL 2** otherwise: the same room, light and controls.
With neither, it says what's missing.
Settings says which one is in use, and how many frames a second it manages while you move. It lowers the sharpness
while you move if frames come too slowly.

| Tried on | Result |
| --- | --- |
| Chromium 158 with WebGL, no graphics card | Works: looking, walking, tapping, styles |
| Chromium 158 with WebGPU, no graphics card | Draws the same room. Tested without a screen |
| A real phone | Not yet |
| WebGPU inside the Claude page | Not yet |

## Setup

```bash
git clone https://github.com/chasechipres/apartment-designer
cd apartment-designer
npm install                           # needs Node 22.18 or newer
git config core.hooksPath .githooks   # refuses AI attribution in commits, and runs the quick checks before a push
npm run dev                           # add ?webgl to the address to try the version without WebGPU
npm run typecheck
npm test
```

## How the room is made

- **From the plan** (`src/scene/`): walls, windows, doors and furniture are built from their real sizes, with no downloaded models.
  Textures, pictures and the trees outside are drawn by `npm run textures`.
- **Soft light, measured once** (`src/light/`): `npm run bake` sends rays from every corner of every surface, for the sky in the windows,
  the lamps and four bounces, in each style and its own daylight (`light` in `src/scene/styles.ts`). It takes over a minute. `npm run bake -- --quick` is rougher and
  takes 25 seconds. Each style adds about half a megabyte to the page. Run it again after changing the plan, the furniture or the colors. When a piece changes, the page measures the light round it
  itself, in the background (`measure.ts`). That takes some seconds, so first the piece gets quick light that fits its shape, with its folds and
  edges darker, and the shadow on the floor and the walls goes where it went (`quick.ts`). What didn't change keeps the light it has.
- **The sun, live** (`src/app/view.ts`): a real shadow, plus one reflection of the room. When you stand still, the page adds up 48
  slightly different frames, so edges get clean and shadows soft, then it stops drawing to save the battery.

## How it works out what fits

`src/plan/` holds the plan as numbers, with nothing drawn, so tests can run it. Everything is in inches, measured inside the walls.

| File | What it does |
| --- | --- |
| `scale.ts` | Turns one length you know into the scale of the whole picture, and reads lengths as people type them |
| `checks.ts` | Finds what's wrong: pieces that overlap or stick out, doors that can't open, chairs that can't pull out |
| `path.ts` | Where a person can stand, and the way round the furniture |
| `settle.ts` | Makes room: finds a whole layout where everything fits, moving as little as it can |
| `pieces.ts` | The furniture and its sizes, and putting a piece against a wall |
| `examples.ts` | The living room, and three invented apartments that the tests use |

- **A door** is tried at every half degree until something stops it, so the answer is "opens 41 degrees", not only "blocked".
- **A chair** needs 30 inches behind the table to pull out. That, and 30 inches for a path, are rules of thumb and not code requirements.
- **Getting it in:** a piece goes through the entry door if its smallest side does, with its legs off when they come off. Beds and L-shaped
  sofas come in parts.
- **Making room:** big pieces go first, to the spots a person would try, like a back against a wall, a coffee table in front of the sofa and
  the TV across from it. It keeps the 30 best layouts as it goes, and the cheapest one wins: moving something costs a little, and an odd spot
  costs more. People have to be able to walk from the front door to the kitchen with 30 inches of room, and to every seat with 18.

## Asking for a change

`src/app/mine.ts` holds one visitor's copy: only what differs from the room the app opens on. The same form is saved in the browser, undone,
and packed into a code (`apt1-`, squeezed and written as letters). Pieces go by name, like `sofa` or `lamp 2`, so an old code still works when
the room changes later. Whatever comes back in is checked value by value: names, sizes, colors and spots inside
the room. What isn't right is left out, and the page says how many things that were. In rooms saved before January 2027 a piece could stand for a
product: it keeps that size and color, and its price and link are gone, like the budget.

`src/shop/ask.ts` is what Claude is told, and the three things it can do: `arrange` furniture, `build` something from parts and change the `look`. It sends
numbers and names, never code. Claude can leave out where something goes, and `arrange` finds the spot. If no layout works, nothing in that
request happens, and Claude gets the reason and what would work, like a smaller size or without one piece. Claude sees the room, each piece's
name and where it stands, what's in view, what you tapped, what you typed, and the last three requests with their answers.

`src/app/changes.ts` compares the room before and after each request, and keeps every difference as a change of its own: what it was and what
it became. A newer change of the same thing takes over from the older one, so the list shows what's different now and not a history. Taking
one back sets only its own facts back, and `settle.ts` makes room when something else has moved in.

## Your own furniture

`src/app/own.ts` is the panel. `src/own/read.ts` asks Claude for a list of parts, like boxes, cushions, legs and outlines, with their colors.
`src/own/parts.ts` checks every value of that list, leaves out the parts that aren't right, builds the rest and stretches the whole to the typed size.

- **Claude also says what it's most like,** and the room treats it that way: a piece like a sofa gets room in front of it. Chairs don't come with it.
- **It never gets smaller to fit.** If there's no room, nothing changes, and the page says what it could take the place of. Nothing may be
  taller than the room, and one that may not get through the front door in one piece comes with a note that says so.
- **The picture** goes to Claude on the visitor's own plan. The page holds it only until it closes, for when something has to be
  fixed. The saved room and a copied code carry the parts, never the picture, which makes a code some hundred characters longer.
- **On a phone** a piece costs no more to draw than the room's own: the 15 it was tried on had 600 to 23,000 triangles, and the
  sofa has 32,000. There are 60 parts at most, with simpler cushions when there are many.

## Setups

`src/own/setups.ts` has the ready ones, written in the same parts as your own furniture and checked by eye, so the same code checks, builds, saves and
undoes them. A setup is one piece or a few: the nook is a chair, a lamp and a side table, and each can be moved or taken out. `arrange` adds
the first where it was asked for and the others beside it, all or none. What the chat builds goes through the same checks, but nobody has looked at it
first: it's as good as Claude's answer.

- **A color can say `theme`** instead of a hex, for wood, fabric and metal, and then it changes with the style.
- **The front door** isn't checked for these, since a setup comes in parts.
- **On a phone** the largest setup, the PC setup, has 12,600 triangles, and the sofa has 32,000.

## Changing it

Every change is a branch and a pull request, with this README updated in the same commit. [CONTRIBUTING.md](CONTRIBUTING.md) has the
steps and what each git hook refuses, and [CLAUDE.md](CLAUDE.md) has the rules Claude follows here.

## Other people's work in here

[three.js](https://github.com/mrdoob/three.js) and [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) are under the MIT
license. The [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk) typeface is under the SIL Open Font License. The built page carries all three licenses at its end. The coding
style in `.claude/ponytail.md` is a copy from [dev-setup](https://github.com/chasechipres/dev-setup), under its own MIT license.
