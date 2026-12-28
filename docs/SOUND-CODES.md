# Sound codes v1

A code is a self-contained recipe. It has no personal name, clock, app or system volume, device, account, saved ID, privacy setting or playback command. A recipient can copy and replay it indefinitely. The check digit detects mistakes, provides no secrecy and misses some transpositions.

## Canonical data

ASCII JSON with decimal integers, no whitespace, no negative zero, arrays only. The outer array is [1, layers, graphic, parametric, movement]. The first value selects generator revision 1. Preserve the original fields, even bypassed bands, muted layers and out-of-band frequencies. See [DSP](DSP.md).

|Position|Value|
|---|---|
|layers|1–8 ordered [color, tone, highPass, lowPass, width, balance, level, muted]|
|color|0 white, 1 pink, 2 brown, 3 green, 4 blue, 5 violet, 6 grey|
|tone|0–100, neutral 50|
|filters|0 off or 1–120. Active high-pass must be below active low-pass|
|width, balance|0–15, 0–14 centered at 7|
|level, muted|0–1000, 0 or 1|
|graphic|[] or ten tenths-dB gains from −120 to 120|
|parametric|0–8 [Hz 20–20000, gain tenths-dB −120…120, hundredths of Q 10–2000]|
|movement|[0,0] or [depth 1–1000, period in ms 1000–120000]|

## Alphabet and forms

Use 0123456789ABCDEFGHJKMNPQRSTVWXYZ. Input is up to 4096 ASCII characters before discarding spaces, hyphens and underscores and folding case. Limit to 2048 normalized symbols. Output in uppercase groups of four joined by underscores. Append one alphabet digit whose index makes the sum of all digit indices zero modulo 32. Decode strictly, validate ranges and compare a fresh encoding with normalized input.

* Compact is mandatory for one unmuted full-level layer without EQ or motion. Concatenate binary 001 then color, tone, high-pass, low-pass, width and balance using 3, 7, 7, 7, 4 and 4 bits respectively. Emit 35 bits most significant first in seven five-bit digits, plus check.
* Otherwise emit digit 8, then canonical JSON bytes high bit first in groups of five, right-padding the last group with zero bits. Append check. Wire format and synthesis version evolve separately.
* Neutral white is 4680_0077. Pink is 4P80_007Q. Brown is 5680_0076. Filtered stereo brown 55G1_PWQW becomes 55G1_PWPX when balance is set to 6. Deep Sleep is 5680_K37G. [Vectors](../fixtures/sound-codes.json) cover extended and rejected cases.
* Paste a raw code or HTTP(S) URL ending in #s=CODE. Pasted destinations are never fetched. Android's base_url resource stays empty until an actual HTTPS base including the deployment subpath is approved. The static player clears fragments before loading its modules. Its share modal uses the current HTTP(S) origin and path, discards query parameters and credentials and appends #s=CODE. This leaves the active address unchanged. Loopback links require the same device and running server. The share icon passes the full link as the browser Web Share URL or Android plain text. With no configured web address, Android passes the raw code. QR always uses the bare canonical code. The copy icons copy the exact adjacent value, including any part clipped on screen. Opening a link previews the sound without playback.

## Library JSON and QR

UTF-8 envelope example with names included

    {"format":1,"names":true,"sounds":[{"name":"Rain","pinned":false,"recipe":[1,[[1,50,0,0,0,7,1000,0]],[],[],[0,0]]}]}

Omit name when names is false. Assign Sound 1, Sound 2 and so on locally. Preserve names of 1–160 UTF-16 units containing non-space text. Preserve pins. Ignore unrelated fields, never import preferences, permissions or playback. Bounds per input file are 4 MiB and 10000 entries. Validate all before a single write. Keep both suffixes collisions with (2), (3) and so on. Skip conflicts preserves existing entries. The library and code formats start at 1. Reject unknown versions without replacing data. Add explicit readers and migration tests before incrementing.

Library QR transfers use compact UTF-8 JSON, up to 28800 bytes. Standard padded base64 is split into chunks of at most 600 characters. Each text QR contains NG1:uuid:count:index:crc:chunk with a random lowercase UUID per set, decimal count 1–64, one-based index and unpadded lowercase hexadecimal CRC32 of the entire JSON byte sequence. Collect by index, accept identical duplicates, reject mixtures or conflicting duplicates. Decode after all parts, verify CRC, preview, then commit. Cancel discards partial state. Use JSON files for larger transfers. Single-sound QR contains the code directly.
