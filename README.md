# apartment-designer

Walk through a furnished living room in 3D, change its style, tap a piece, and find real ones like it to buy that fit the room.

![A living room in 3D in the afternoon sun: a beige sofa, an oval oak table, a paper lamp and an armchair on a ribbed rug](docs/room.webp)

It's early, and it's one room on purpose. Once this room works well, it grows to whole apartments, from their floor plan.

## What works now

- **Walk in.** Drag to look, and tap the floor to walk there. With a mouse, drag with the right button to slide sideways, forward or back.
  The arrow keys and WASD walk too. Walls and furniture stop you. Pinch or scroll to zoom.
- **Three styles:** Japandi, mid-century and Scandinavian change the colors, the picture on the wall and the light that bounces off them.
- **Colors** for the walls, the sofa, the wood and the pillows, on top of a style. The search asks for them by name. New walls change the
  light in the whole room, which is measured again in the background.
- **Tap a piece and find ones to buy.** On the Claude page, Claude searches the web for products like the drawn one: same kind, shape,
  color and material, and close in size. What looks different is left out, and the panel says how many. When nothing matches, Claude looks
  again with simpler words and shows the closest real ones, each with how it differs. Prices and sizes are there if the listing gave them.
  The demo opens a shop's own search instead, in a few everyday words like "beige sofa".
- **Try it in the room.** Tap a match and it takes the drawn piece's place at its listed size and color, and the light round it is measured
  again. The small pictures are drawn the same way. They aren't the shop's photos, which can't load inside a Claude page.
- **Does it fit?** Each match is checked in its spot: walls, other furniture, doors, chairs, 30 inches to walk past, and getting it in
  through the front door. A listing without sizes says so.
- **Ask for a change.** On the Claude page, type what you want, like "make it cozier" or "move the lamp to the window", and Claude moves,
  turns, resizes, recolors, adds or takes out furniture, or changes the colors, style or budget. For something big, like an L-shaped sofa,
  other pieces move to make room, and Claude says which. Everything has to fit, with the front door opening and room to walk. If nothing
  works, Claude says what would. Colors you set stay when you ask for something else, also when you try another style in the chat.
- **"The table"** is the piece you tapped, talked about last or have in view. When that could still be two, Claude asks.
- **The chat panel** shows only your latest request and its answer, and lets a little of the room through. It folds down into the box at the bottom, which then shows when Claude is done.
  On a phone, swipe it down, like the other panels that open from the bottom.
- **Undo** is in the panel, and next to the box when it's folded. The list of changes, like "Clay walls" or "L-shaped sofa", opens from
  there too, and each one can be taken back while the rest stays. If something else stands there now, pieces move to make it fit.
- **Your own copy.** All of this changes only your copy, kept in your browser. Undo goes back up to 20 changes, and Start over brings back
  the room as it was. **Copy my apartment** gives a code, or a link on the demo, that opens the same room on another device.
- **A budget.** The list behind the room's name shows what you picked, what it costs and what's left. Each piece gets a share of what's
  left, and the search looks for that price.
- **One setting for shops.** Amazon only or any shop, for the whole app. It's behind the button next to the title. It's kept in the browser too.

## What's next

- **More rooms,** then a whole apartment from its floor plan and one length you know, and saved apartments.

## Two versions, one file

`npm run build` makes one page, `dist/index.html`, with everything inside it. The same file is both versions:

| | Demo page | Claude page |
| --- | --- | --- |
| Where | [GitHub Pages](https://chasechipres.github.io/apartment-designer/) | [A page inside Claude](https://claude.ai/artifact/EDEtEeDN8fmFXZS6FXjPkv) |
| Sign-in | None | Claude |
| Asking for a change | Not there, since it has no Claude | Claude, on the visitor's own plan |
| Finding things to buy | A link to Amazon's search or Google Shopping, and one to the Claude page | Claude searches the web, on the visitor's own plan |

Claude's web search only runs for people in the page owner's organization, so anyone else who opens a shared Claude page gets the
shop search link too.

The demo goes out by itself: every push to `main` runs the tests and publishes the page, once Pages is on (Settings > Pages > Source:
GitHub Actions). Until then that workflow skips itself.

A merge that changes what visitors see also updates the Claude page, at the same link and with the same sharing. To catch an old one,
every build has a short name. The page shows it in Settings, and `page.json` says which one it should be:

```bash
npm run page                  # builds the page and writes its name to page.json; the tests fail if you forget
npm run page:check 1a2b3c4d   # is this, from the live page's Settings, the right one?
```

`uses` in `page.json` is what the page asks of Claude: a search with the web, and no Comment button. Commenting takes the left click, so
with that button on, a left drag didn't turn the view.

## What you need to run it

A recent browser. It draws with **WebGPU** where the browser has it, and with **WebGL 2** otherwise: the same room, light and controls.
With neither, it says what's missing.
Settings says which one is in use, and how many frames a second it manages while you move. It lowers the sharpness
while you move if frames come too slowly.

| Tried on | Result |
| --- | --- |
| Chromium 158 with WebGL, no graphics card | Works: looking, walking, tapping, styles, trying a product (with made-up results) |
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
  the lamps and four bounces, in each style. It takes about a minute. `npm run bake -- --quick` is rougher and takes 15
  seconds. Run it again after changing the plan, the furniture or the colors. When a piece changes, the page measures the light round it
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

## Where links come from

`src/shop/links.ts` writes the search and decides which answers may be shown. A product link is one that the web search returned, on a
shop's own address, for one product, with any tracking cut off the end. Nothing is scraped and no link is made up. IKEA is left out because
its terms forbid links to a product.

Claude reads the price, size, color and material off each listing and compares them with the drawn piece. Price and size are shown as
Claude reported them, and a missing one stays missing. Prices change, so the shop has the last word. `src/shop/fit.ts` checks each match in
the room. The search gets the piece, its size, the style, its color and about what to spend on it, and nothing about you or your home.

## Asking for a change

`src/app/mine.ts` holds one visitor's copy: only what differs from the room the app opens on. The same form is saved in the browser, undone,
and packed into a code (`apt1-`, squeezed and written as letters). Pieces go by name, like `sofa` or `lamp 2`, so an old code still works when
the room changes later. Whatever comes back in is checked value by value: names, sizes, colors, spots inside the room, and links that have to be
a shop's own product page. What isn't right is left out, and the page says how many things that were.

`src/shop/ask.ts` is what Claude is told, and the three things it can do: `arrange` furniture, change the `look`, set the `budget`. It sends
numbers and names, never code. Claude can leave out where something goes, and `arrange` finds the spot. If no layout works, nothing in that
request happens, and Claude gets the reason and what would work, like a smaller size or without one piece. Claude sees the room, each piece's
name and where it stands, what's in view, what you tapped, what you typed, and the last three requests with their answers. It doesn't see shop listings.

`src/app/changes.ts` compares the room before and after each request, and keeps every difference as a change of its own: what it was and what
it became. A newer change of the same thing takes over from the older one, so the list shows what's different now and not a history. Taking
one back sets only its own facts back, and `settle.ts` makes room when something else has moved in.

Web search can't be used in the same call, so finding products stays with the piece you tap.

## Changing it

Every change is a branch and a pull request, with this README updated in the same commit. [CONTRIBUTING.md](CONTRIBUTING.md) has the
steps and what each git hook refuses, and [CLAUDE.md](CLAUDE.md) has the rules Claude follows here.

## Other people's work in here

[three.js](https://github.com/mrdoob/three.js) and [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) are under the MIT
license. The [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk) typeface is under the SIL Open Font License. The built page carries all three licenses at its end. The coding
style in `.claude/ponytail.md` is a copy from [dev-setup](https://github.com/chasechipres/dev-setup), under its own MIT license.
