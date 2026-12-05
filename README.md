# War.app tools

Static calculators for war.app strategy, served at https://pdxlife.github.io/wl-tools/ and
linked from the [strategy guide](https://custom.wl-stats.com/strategy). Each tool keeps its
settings in the address after `#`, so a link brings them back. The look is shared in `style.css`,
with a light and a dark theme: `theme.js` follows the system setting until a visitor picks one in
the menu, and remembers that choice in the browser;
a new tool is a folder with its own `index.html`, plus a link in each page's menu and in the index.

## Pick combinations (`picks/`)

For games with manual distribution: 1v1, 2v2, 3v3 and free for all with 3 to 6 players. It shows
every set of your picks you can end up with and from which places in the pick order, which results
tell you your place (and so, with cyclic move order, when you move first), whether you can be shut
out of a region of picks, and which picks you can lose together.

Starts are handed out one at a time, forwards then backwards: first, second, second, first, ... in
1v1, and 1st, 2nd, 3rd, 4th, 4th, 3rd, ... with four players. Each player gets the highest free
pick on their list, or a random start once it runs out. Every other player's list can be anything,
so `picks/picks.js` walks every choice they can make; teammates count like anyone else. Each run of
other players' turns is handled at once, and picks too far down the list to reach you are dropped,
which keeps the largest settings to well under a second.

Its Template search box, which matches names, lists, starts and move order, fills in the game, starts and move order of an AWP, MTL or Clan League template.
The settings come from [wl-stats](https://custom.wl-stats.com/templates) and are kept in
`picks/templates.js`, since the page makes no network requests. Templates where players don't pick, or
that have more starts than the page handles, are left out.

Its Read the settings of a game box fills in the same settings from pasted text: a war.app game's
Settings window, the settings table on wl-stats, `Label: value` lines such as `Territory limit: 4`
or `Move order: Cycle`, the settings JSON from the war.app API, or a template link. A game's
Settings window doesn't say how many players there are, so the game is then picked by hand. `picks/settings.js` reads it. It warns when starts are
handed out automatically, or when the size or number of starts is more than the page handles.
A link can carry such text as `settings=` after `#`, with the picks as `p=` and the game as `g=`: the page reads it
as if pasted, then drops it from the address.

To refresh the template list:

```bash
npm run templates
```

## Blockade calculator (`blockade/`)

Sizes a blockade with a failed transfer-only, which locks armies in place, and a percentage
transfer back as the last order, so the blockade has the size you want whether or not you are
attacked. Combat, rounding, luck and the stand-guard rule follow the war.app wiki; marked armies
stay marked when the stack is hit, as in GiantFrog's formulas in the "Blockade pro" forum thread.

## Run it

No build step. Serve the folder and open it:

```bash
python3 -m http.server 8790
```

```bash
npm test
```
