# War.app tools

Static calculators for war.app strategy, served at https://pdxlife.github.io/wl-tools/ and
linked from the [strategy guide](https://custom.wl-stats.com/strategy).

- `picks/`: pick combinations for 1v1 games with manual distribution. Starts go out first picker,
  second, second, first, ...; each player gets their highest free pick. It lists every set of picks
  you can end up with, which ones show who picked first, which regions you can lose and which picks
  you can lose together.
- `blockade/`: sizing a blockade with a failed transfer-only (it locks armies in place) and a
  percentage transfer back as the last order, so the blockade has the size you want whether or not
  you are attacked. Combat, rounding, luck and the stand-guard rule follow the war.app wiki;
  marked armies stay marked when the stack is hit, as in GiantFrog's formulas in the
  "Blockade pro" forum thread.

Each tool keeps its settings in the address after `#`, so a link brings them back. Shared look in
`style.css`; a new tool is a folder with its own `index.html`, a link in each page's menu and in
the index.

No build step. Serve the folder and open it:

```bash
python3 -m http.server 8790
```

```bash
npm test
```
