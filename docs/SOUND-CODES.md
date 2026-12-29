# Sound codes · generator revisions 1 and 2

A code is a self-contained recipe. It has no personal name, clock, app or system volume, device, account, saved ID, privacy setting or playback command. A recipient can copy and replay it indefinitely. The check digit detects mistakes, provides no secrecy and misses some transpositions.

## Canonical data

ASCII JSON with decimal integers, no whitespace, no negative zero, arrays only. The outer array is [revision, layers, graphic, parametric, movement]. Use revision 1 unless at least one layer has its own effects. Preserve the original fields, even bypassed bands, muted layers and out-of-band frequencies. See [DSP](DSP.md).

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

Use 0123456789ABCDEFGHJKMNPQRSTVWXYZ. Input is up to 4096 ASCII characters before discarding spaces, hyphens and underscores and folding case. Limit to 2048 normalized symbols. Output in uppercase groups of four joined by underscores. Append one alphabet digit whose index makes the sum of all digit indices zero modulo 32. While typing a bare code, both entry fields capitalize ASCII letters and insert underscores between groups. Preserve spaces and hyphens when supplied. Leave links, typed lowercase URL prefixes and library QR parts intact. Decode strictly, validate ranges and compare a fresh encoding in the received format with normalized input. Reject extra digits, nonzero padding and alternate representations.

* Compact is mandatory for one unmuted full-level layer without EQ or motion. Concatenate binary 001 then color, tone, high-pass, low-pass, width and balance using 3, 7, 7, 7, 4 and 4 bits respectively. Emit 35 bits most significant first in seven five-bit digits, plus check.
* Extended revision 1 output uses marker 9. Revision 2 uses marker A. Both share the same grouping and checksum.
* Legacy extended input uses digit 8, then canonical JSON bytes high bit first in groups of five, right-padding the last group with zero bits, then the check digit. Keep the original validation rules, including rejection of simple recipes in extended form. Re-sharing a valid legacy recipe emits marker 9.
* Neutral white is 4680_0077. Pink is 4P80_007Q. Brown is 5680_0076. Filtered stereo brown 55G1_PWQW becomes 55G1_PWPX when balance is set to 6. Deep Sleep is 5680_K37G. [Vectors](../fixtures/sound-codes.json) cover extended and rejected cases.
* Paste a raw code or HTTP(S) URL ending in #s=CODE. Pasted destinations are never fetched. Android uses https://underscore.nickspeelman.com/ as base_url. Incoming app links accept that HTTPS root with or without the trailing slash and a #s=CODE fragment. Opening the root alone leaves the current sound unchanged. The static player clears fragments before loading its modules. Its share modal uses the current HTTP(S) origin and path, discards query parameters and credentials and appends #s=CODE. This leaves the active address unchanged. Loopback links require the same device and running server. The share icon passes the full link as the browser Web Share URL or Android plain text. With no configured web address, Android passes the raw code. Single-sound QR uses the displayed link when available, otherwise the code. The copy icons copy the exact adjacent value, including any part clipped on screen. Opening a link previews the sound without playback.

## Packed extension (marker 9)

Write unsigned fields most significant bit first. After marker 9, concatenate the fields without alignment, right-pad with zeros to a multiple of five bits and emit one alphabet digit per five bits. Include the marker in the check digit calculation. The maximum is 151 symbols including the check digit, or 188 characters with underscores.

1. Header fields are layer count minus one (3 bits), graphic EQ present (1), parametric band count (4) and movement present (1). Reject band counts above eight.
2. Each layer begins with a sparse flag. The eight values use 3, 7, 7, 7, 4, 4, 10 and 1 bits in recipe order. Always write color and muted. For a sparse layer, immediately before each of the six middle values write a presence bit, then the value only when different from its default. The defaults in order are 50, 0, 0, 0, 7 and 1000. Use sparse exactly when omitted widths total more than six bits. Dense layers carry all values without presence bits.
3. When graphic EQ is present, write a sparse flag set exactly when at most eight of the ten gains are nonzero. In sparse mode write a bit before each gain and omit zero gains with a clear bit. Dense mode stores all ten. Each stored gain uses eight bits with 120 added. A present all-zero EQ remains distinct from an absent EQ.
4. Each parametric band stores Hz (15), gain plus 120 (8) and hundredths of Q (11), including bands with zero gain. Present movement stores nonzero depth (10) and period in milliseconds (17). Absent movement restores [0,0].
5. Validate every resulting field using the recipe ranges above. Re-encode for exact comparison. For example, white with level 700 becomes 9010_3BRG. The two-layer fixture becomes 9418_3BRG_19C0_Y.

## Layer effects (revision 2, marker A)

Keep the last three outer fields for Whole mix. An unaffected layer keeps its eight fields. A layer with effects appends three arrays in order, graphic, parametric and movement, using the same ranges as Whole mix. At least one appended block must be present. An empty block [[],[],[0,0]] is invalid. An enabled flat graphic EQ or a zero-gain band counts as present. Muting a layer preserves its settings. Removing the last layer effect returns the sound to revision 1.

Start with the marker 9 payload through the whole-mix movement, without padding. For each layer in order write one presence bit. If set, immediately write the graphic flag (1 bit), band count (4) and movement flag (1), then the same graphic, band and movement payloads as steps 3–4. Pad only once at the end. Use marker A (alphabet index 10) and the ordinary check digit. At most 3,837 payload bits give 770 symbols including marker and check. Validate and re-encode canonically. Only marker A carries revision 2. Existing simple, 8 and 9 codes keep their prior meanings.

The library envelope remains format 1 and can contain either revision. A reader without revision 2 support cannot import a backup containing layer effects. Expansion and focus states never travel.

## Library JSON and QR

UTF-8 envelope example with names included

    {"format":1,"names":true,"sounds":[{"name":"Rain","pinned":false,"recipe":[1,[[1,50,0,0,0,7,1000,0]],[],[],[0,0]]}]}

Omit name when names is false. Assign Sound 1, Sound 2 and so on locally. Preserve names of 1–160 UTF-16 units containing non-space text. Preserve pins. Ignore unrelated fields, never import preferences, permissions or playback. Bounds per input file are 4 MiB and 10000 entries. Validate all before a single write. Keep both suffixes collisions with (2), (3) and so on. Skip conflicts preserves existing entries. The library and code formats start at 1. Reject unknown versions without replacing data. Add explicit readers and migration tests before incrementing.

Library QR transfers use compact UTF-8 JSON, up to 28800 bytes. Standard padded base64 is split into chunks of at most 600 characters. Each text QR contains NG1:uuid:count:index:crc:chunk with a random lowercase UUID per set, decimal count 1–64, one-based index and unpadded lowercase hexadecimal CRC32 of the entire JSON byte sequence. Collect by index, accept identical duplicates, reject mixtures or conflicting duplicates. Decode after all parts, verify CRC, preview, then commit. Cancel discards partial state. Use JSON files for larger transfers. Existing bare-code QR remains readable.
