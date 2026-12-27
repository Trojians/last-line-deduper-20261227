# last-line-deduper-20261227

Last-Line Deduper: a Node 22 program that keeps one copy of every
different line of a text file — the last one — in the order of those
last places, as fast as it can. It reads the single `<id>.in` file in
`/input` and writes the answer to `/output/<id>.out`.

Lines are compared byte-exactly: no trimming, no case-folding, and a
line ends at an LF and nowhere else, so a byte-order mark, U+2028,
U+2029, U+0085, vertical tabs and form feeds are ordinary bytes of a
line. Every kept line is written with its own bytes and one LF.

`main.ts` is a one-line import of `main.mjs`, where the program lives.
It walks the input buffer from the end backwards — the first time a
line is met on that walk is its last place in the file — and compacts
the kept lines in place towards the end of the same buffer, so no
second buffer is allocated. Lines of one to three bytes are known by
direct lookup tables; longer lines go through a packed
open-addressing hash table, and every hash match is verified against
all the line's bytes. Nothing is decoded and no third-party packages
are used.

[![](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/Trojians/last-line-deduper-20261227/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/Trojians/last-line-deduper-20261227/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
