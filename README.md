# Pick combinations

A small static site for war.app games with manual distribution: 1v1, 2v2, 3v3 and free for all
with 3 to 6 players. Set the game, the starts per player and the length of your pick list, and it
shows:

- every set of your picks you can end up with, and from which places in the pick order it can
  happen, with one way each result can come about;
- which results tell you your place in the pick order, and so (with cyclic move order) when you
  move first;
- for picks you group into regions, how many of them you always get and whether your opponent can
  shut you out;
- which picks among your first few you can lose together.

It rebuilds Norman's WarLight pick combinations and 5siell's pick combinations notebook, which
are no longer online, and goes with the "Picks and move order" section of the
[strategy guide](https://custom.wl-stats.com/strategy).

## How it works

The players are put in an order and starts are handed out one at a time, forwards then backwards:
first, second, second, first, ... in 1v1, and 1st, 2nd, 3rd, 4th, 4th, 3rd, ... with four players.
At each turn a player gets the highest pick on their list that is still free (a random start once
the list is used up). Every other player's list can be anything, so `picks.js` walks every choice
they can make: one of your still-free picks, or somewhere else. Teammates count like any other
player, so a 2v2 is the same calculation as a 4-player free for all.

Each run of other players' turns is handled at once, and picks too far down your list to reach you
any more are dropped, which keeps the largest settings (8 starts in 1v1 and 2v2, 5 in 3v3, lists of
up to 16) to well under a second in the browser.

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
