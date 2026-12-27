// Last-Line Deduper: keep the last copy of every distinct line, in the
// order of those last places, byte-exactly. A line ends at LF only.
//
// The input buffer is walked from the end backwards, so the first time
// a line is met on this walk is its last place in the file: that copy
// is kept and every earlier copy is dropped. Kept lines are compacted
// in place towards the end of the same buffer (the answer is never
// longer than the input), so no second buffer is allocated and the
// write is a subarray of the read. A kept line is copied to a position
// at or after its own start, which never touches the not-yet-scanned
// prefix; the table stores the moved copy's new start, and later
// copies land strictly before it, so stored lines are never
// overwritten either.
//
// Lines of one to three bytes are known exactly by direct lookup
// (a byte table for lengths 1 and 2, a bitset for length 3), which
// covers the very short lines these files are mostly made of. Longer
// lines go through an open-addressing table whose 32-bit entries pack
// a 5-bit tag from the line's hash above a 27-bit start offset (the
// brief bounds the input under 64 MiB). The hash is FNV-1a over the
// line's bytes in reverse order, accumulated during the backward scan
// itself, so the bytes are visited once for boundary and hash alike.
// A tag match is always verified against every byte of the stored
// line plus its terminating LF, so hash collisions of any kind only
// cost a comparison, never correctness. Nothing is decoded, so a
// byte-order mark, U+2028 and friends are ordinary bytes.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

process.umask(0o22);
const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir).find((f) => f.endsWith(".in"));
const b = readFileSync(inDir + "/" + name);
const n = b.length;
if (n === 0) {
  writeFileSync(outDir + "/" + name.slice(0, -3) + ".out", b);
  process.exit(0);
}

// Rehash into a table twice the size. Entries hold only a tag and a
// start, so each stored line's hash is recomputed from its bytes in
// the compacted suffix, where kept lines sit intact.
function grow(tab, cap) {
  const next = new Int32Array(cap * 2);
  const mask = cap * 2 - 1;
  for (let i = 0; i < cap; i++) {
    const entry = tab[i];
    if (entry === 0) continue;
    const s = (entry & 0x7ffffff) - 1;
    let e = s;
    while (b[e] !== 10) e++;
    let h = 0x811c9dc5 | 0;
    for (let k = e - 1; k >= s; k--) h = Math.imul(h ^ b[k], 0x01000193);
    let slot = (h ^ (h >>> 16)) & mask;
    while (next[slot] !== 0) slot = (slot + 1) & mask;
    next[slot] = entry;
  }
  return next;
}

let cap = 4096;
while (cap < n / 6 && cap < 4194304) cap *= 2;
let mask = cap - 1;
let tab = new Int32Array(cap);
let limit = (cap * 7) / 10;
let kept = 0;
// Direct tables only pay for themselves on larger files.
const seen1 = n > 32768 ? new Uint8Array(256) : null;
const seen2 = n > 32768 ? new Uint8Array(65536) : null;
const seen3 = n > 32768 ? new Uint8Array(1 << 21) : null;

let w = n; // start of the compacted answer inside b
let e = n - 1; // LF ending the current line
let h = 0x811c9dc5 | 0;
for (let i = n - 2; ; i--) {
  const c = i >= 0 ? b[i] : 10;
  if (c !== 10) {
    h = Math.imul(h ^ c, 0x01000193);
    continue;
  }
  const s = i + 1;
  const len = e - s;
  if (len === 3 && seen3 !== null) {
    const x = b[s], y = b[s + 1], z = b[s + 2];
    const code = (x << 16) | (y << 8) | z;
    const byte = code >> 3, bit = 1 << (code & 7);
    if ((seen3[byte] & bit) === 0) {
      seen3[byte] |= bit;
      w -= 4;
      b[w] = x; b[w + 1] = y; b[w + 2] = z; b[w + 3] = 10;
    }
  } else if (len === 2 && seen2 !== null) {
    const x = b[s], y = b[s + 1];
    const code = (x << 8) | y;
    if (seen2[code] === 0) {
      seen2[code] = 1;
      w -= 3;
      b[w] = x; b[w + 1] = y; b[w + 2] = 10;
    }
  } else if (len === 1 && seen1 !== null) {
    const x = b[s];
    if (seen1[x] === 0) {
      seen1[x] = 1;
      w -= 2;
      b[w] = x; b[w + 1] = 10;
    }
  } else {
    const tag = h & ~0x7ffffff;
    let slot = (h ^ (h >>> 16)) & mask;
    for (;;) {
      const entry = tab[slot];
      if (entry === 0) {
        if (kept >= limit) {
          tab = grow(tab, cap);
          cap *= 2;
          mask = cap - 1;
          limit = (cap * 7) / 10;
          slot = (h ^ (h >>> 16)) & mask;
          continue;
        }
        kept++;
        w -= len + 1;
        // Short lines copy fastest byte by byte backwards (which is
        // also the overlap-safe direction, since w >= s); a long
        // line is one native memmove instead.
        if (len > 64) b.copyWithin(w, s, e + 1);
        else for (let k = len; k >= 0; k--) b[w + k] = b[s + k];
        tab[slot] = tag | (w + 1);
        break;
      }
      if ((entry & ~0x7ffffff) === tag) {
        const s2 = (entry & 0x7ffffff) - 1;
        let k = 0;
        while (k < len && b[s2 + k] === b[s + k]) k++;
        // The stored line must end exactly here too: its byte at
        // offset len is LF only when both lengths agree, since no
        // line holds an LF inside.
        if (k === len && b[s2 + len] === 10) break;
      }
      slot = (slot + 1) & mask;
    }
  }
  if (i < 0) break;
  e = i;
  h = 0x811c9dc5 | 0;
}
writeFileSync(outDir + "/" + name.slice(0, -3) + ".out", b.subarray(w));
