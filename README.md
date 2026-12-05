# Pick combinations

A small static site for 1v1 war.app games with manual distribution. Set the starts per player and
the length of your pick list, and it shows:

- every set of your picks you can end up with, and whether it can happen when you picked first,
  second or either, with one way each result can come about;
- which results tell you who picked first, and so (with cyclic move order) who moves first on
  which turns;
- for picks you group into regions, how many of them you always get and whether your opponent can
  shut you out;
- which picks among your first few you can lose together.

It rebuilds Norman's WarLight pick combinations and 5siell's pick combinations notebook, which
are no longer online, and goes with the "Picks and move order" section of the
[strategy guide](https://custom.wl-stats.com/strategy).

## How it works

Starts are handed out in the order first, second, second, first, first, second, ... and at each
turn a player gets the highest pick on their list that is still free (a random start once the list
is used up). The opponent's list can be anything, so `picks.js` walks every choice the opponent
can make at each of their turns: one of your still-free picks, or somewhere else. That is small
enough to enumerate in the browser up to 8 starts with a list of 16.

The tests in `test/` check it against the statements in the strategy guide.

## Run it

No build step. Serve the folder and open it:

```bash
python3 -m http.server 8790
```

```bash
npm test
```

Settings, regions and pick names are kept in the address after `#`, so a link brings them back.
