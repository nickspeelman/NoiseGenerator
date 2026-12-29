# Alpha verification

## Alpha 26

Chrome checked initial expansion, automatically closing the previous layer, keeping manually reopened layers visible, removal, independent Whole mix controls, layer help and sharing, reset and the existing offline preview checks. Node checked old codes, a new shared fixture, backups, isolated stereo processing and worklet playback. A separate dense 770-symbol round trip passed. All eight JVM tests passed including cross-platform code, QR, backup and fixed-seed audio comparisons at 44.1 and 48 kHz. Debug and unsigned release builds and permission checks passed. Inspected build 26 for the verified-link declaration and absence of Internet permission. Lint reported 0 errors, 13 warnings and 1 hint.

Physical-device layout, rotation, TalkBack, focus interruptions, listening and sustained playback performance with eight fully processed layers remain unverified.

## Alpha 25

Chrome checked the heading order with two layers, Whole mix before Equalizer and Slow pulse, and the matching structure in Customize sound. At 360 px a long Quick Sounds label truncated on one line with equal button heights and the full accessible label and tooltip. Reviewed the browser screenshots. Android unit tests, debug and release builds, lint and permission checks completed successfully. Native layout and TalkBack remain unverified on a device.

## Alpha 24

Chrome confirmed that the hint directly below Continuous color names that slider. Android unit tests, debug and release builds, lint and permission checks completed successfully. Native layout remains unverified on a device.

## Alpha 23

Chrome checked Back cancellation, discard, keeping and reverting live changes, reset, saving, applying a draft, the beforeunload handler and preview above navigation. Checked worklet messages for live preview edits, restoring the prior timed mix and returning to silence, including starting preview first after an offline reload. Reviewed the 360 × 800 layout. Node sound and worklet tests, eight JVM tests, both Android builds and permission checks passed. The release APK has no Internet permission. Lint reported 0 errors, 13 warnings and 1 hint.

Still to check on Android hardware are Back, rotation, focus loss, unplugging, timer expiry during preview, quick exits, notification controls and TalkBack. Browser shutdown prompts depend on the browser and were not verified on mobile. No listening test was performed.

## Alpha 22

Chrome checked the caption directly below Continuous color, separate filter help, absence of the Equalizer summary button, individual EQ dialogs and changing a new Pink layer to Blue while the original stayed White. Node sound and playback checks, eight JVM tests, debug and unsigned release builds and permission checks passed. APK inspection confirmed no Internet permission. Lint reported 0 errors, 13 warnings and 1 hint. Android visual and screen reader checks remain outstanding.

## Alpha 21

Chrome checked Sound Lab help during timed playback, offline help for all ten graphic sliders, parametric controls and pulse timing, keyboard focus after Escape, Close, linked tone controls and filter limits. Reviewed the title, slider rows and a filter dialog at 360 × 800. Node sound and worklet tests and all eight JVM tests passed, including matching the 28 shared explanations. Both APK builds and permission checks passed. The release has no Internet permission. Lint reported 0 errors, 13 warnings and 1 hint. Native dialog layout, TalkBack, Back, rotation and interruptions while help is open still need device testing.

## Alphas 19–20

Chrome checked the Quick Sounds heading and editor shortcut during timed playback, the empty and populated Saved sounds menus, cancellation, saving a long name, backup help, file selection, restore preview, sharing and offline playback. Reviewed the player and library at 360 × 800. Node sound and worklet tests and all eight JVM tests passed. Debug and unsigned release assembly, lint and permission checks passed. Alpha 20 lint reported 0 errors, 13 warnings and 1 hint. The packaged release has no Internet permission. Android screen reader navigation, rotation and interruptions during the system file picker still need device testing.

## Alphas 14–18

Chrome checked the simplified Share dialog, combined library, name selection, separate backup controls, menus and quick assignment shortcut. The replacement picker listed three buttons and Cancel. Checked assignment from built-in, saved and unsaved sounds, hidden duplicate action, timer continuity, reset and offline playback. Sound Lab opened with White, allowed editing and sharing during playback without replacing the current code, started fresh after leaving, saved a separate entry and applied a draft explicitly. Reviewed Player, More sounds and Sound Lab at 360 × 800 and checked horizontal overflow at 320 px with enlarged text.

Node sound and worklet tests and all eight JVM tests passed. Android debug and unsigned release builds, permission checks and packaged manifest inspection passed. Alpha 18 lint reported 0 errors, 13 warnings and 1 hint. Verify Android navigation, TalkBack, rotation during draft editing, dedicated mode, hardware interruptions and system share sheet return on a device.

## Alpha 13

Chrome displayed 55G1_PWQW when typing 55g1pwqw and passed Backspace, lowercase extended paste, link preview, sharing, restore and offline checks. Shared entry fixtures passed on Android and web, including mixed-case paths and library QR text. Node sound and worklet tests and eight JVM tests passed. Debug and unsigned release builds, permission guards and APK inspection passed. Lint reported 0 errors, 13 warnings and 1 hint. Physical Android keyboard and cursor behavior remain untested.

## Alpha 12

Android and web passed shared compact, legacy, packed, invalid and entry-format fixtures. The JVM also checked 200 generated web recipes and codes in both directions. Encoding those recipes with the previous web encoder and decoding with the new reader preserved every field. Total grouped length fell from 85,246 to 20,490 characters. The maximum-length fixture has 188 characters.

Chrome passed manual grouping, Backspace, ungrouped extended preview, pasted link, sharing, QR, backup, restore and offline playback. Node sound and worklet checks passed. Eight JVM tests passed with none skipped, including QR decoding. Debug and unsigned release builds and permission checks passed. The packaged release has no Internet permission. Lint reported 0 errors, 13 warnings and 1 hint. Android keyboard composition, cursor edits, rotation, real camera scanning and interruptions during entry still need device checks.

## Alpha 11

Chrome passed the editor and library storage notice checks, expandable backup instructions, restore disclosure, file round trip, sharing, offline playback and narrow layouts. Reviewed the populated Saved sounds screen at 360 × 800. Node sound and worklet tests passed. No real browser eviction or cross-device transfer was simulated. Android changes for this task were limited to version metadata. The Android package was last built at alpha 10.

## Alpha 10

Chrome checked restore help and focus, Select all and clear, file backup and restore, selected library QR, row Share and focus return, single-row named export with two checked, Load, Rename, Delete, Pin, Duplicate and Edit. Checked a populated list at 360 px and at 320 px with 150% text. The expanded run used a longer test timeout after a local page load timed out during the Android build. Offline playback and Node sound and timer checks passed.

Eight JVM tests passed with none skipped. Debug and unsigned release assembly, permission guards and APK inspection passed. Lint reported 0 errors, 13 warnings and 1 hint. Still check Android row sizing, TalkBack, rotation, system picker cancellation and returning to the list during an audio interruption on a device.

## Alpha 9

Node sound and worklet tests passed. At 48 kHz full-level white noise measured 0.426 RMS after the web master ramp versus about 0.141 at unity. This is a digital measurement. Chrome passed both copy actions, link share and QR canvas comparisons, import, restore, timer, mobile layout and offline playback. The Pages generation step passed local checks with absent, malformed and synthetic valid fingerprints.

All eight Android JVM tests passed, including ZXing decoding of compact and large web-generated link QR samples. Debug and unsigned release assembly, lint and permission guards passed. The packaged release declares the verified host filter and no Internet permission. Still check signed domain verification, cold and warm link opens, rotation during preview, interruption and timer behavior on hardware, camera scanning, actual sound levels and the deployed offline update. No deployment or signing performed.

Run [README commands](../README.md) from the root. For a clean Android build put :app:clean before the other Gradle tasks. Run both Node tests first. CoreTest.browserParity uses build/interop.json generated by tests/sound.mjs and otherwise skips. Generated results, screen captures, Gradle caches and local.properties stay untracked.

## Automated and visual checks

* JVM tests exercise the production Java codec and PCM engine outside Android. Tests cover valid, invalid and normalized codes, randomized round trips, privacy presets and legacy transport, monotonic and local clocks, edits across blocks, library conflicts and mixed and unordered transfers. The web suite substitutes every legal symbol in each valid example. The browser changes 55G1_PWQW into 55G1_PWPX. JVM comparison checks the changed recipe and five browser QR matrices via ZXing including multipart data.
* Seed 77, 32768 frames per case. For the five slope targets, fit power over five octave bands starting at 250 Hz with 48 Hann-windowed bins each. At 44.1 kHz, white, pink, brown, blue, violet measured +0.22, −2.81, −5.77, +3.16, +6.17 dB/octave. At 48 kHz they measured +0.02, −3.02, −6.01, +2.96, +5.90. Tolerance 0.5. Across neutral colors, left RMS 0.1137–0.1550, absolute block mean below 0.024, peak below 0.48 at unit master. Mono correlation 1, wide white within 0.05 of zero. Engine comparisons check both RMS values, left peak, mean and non-silent channel correlation to 1e−7. A silent channel has undefined correlation, so check zero energy directly.
* Worklet block tests cover onset, live changes, extension during fade, pause and expiration. Chrome with muted output served under /player/ checked actual nonzero spectrum, code preview, fragment cleanup, invalid entry, keyboard editing, save, JSON export without names, reimport, browser deletion, cache readiness, offline reload and playback. Request checks reject external destinations, hashes and queries. Captures cover desktop and 360 px light, dark and black. Circle-mask comparison with Aside covered 24, 48 and 96 px. No hardware listening inference follows from these tests.
* Release guard runs as part of packaging and testPermissionGuard feeds ordinary and SDK-qualified permission tags. Inspect the packaged result with aapt2 dump permissions app/build/outputs/apk/release/app-release-unsigned.apk. Expected permissions are FOREGROUND_SERVICE, FOREGROUND_SERVICE_MEDIA_PLAYBACK, WAKE_LOCK and CAMERA only.

## 0.1.0-alpha7 settings clarity

Seven JVM tests passed. Coverage includes every Playback and Privacy preset, a custom setting and its nearest match, returning to an exact match, effective name visibility, legacy transfer rules and timer fade descriptions. Android debug and unsigned release builds, permission guards and packaged permission inspection passed. Lint reported 0 errors, 14 warnings and 1 hint.

Node sound and worklet tests passed. Chrome checked opening and closing information dialogs without changing the recipe, keyboard focus return, current sound indicators, a 30-minute timer extended to 45 then replaced with 15, live editing, sharing, restore and offline playback. Reviewed a 360 px Quick sounds help capture.

No Android UI run was available. Test the native rows with TalkBack and enlarged text, taps and switch drags, cancelled privacy and speaker confirmations, rotation, changes during audio interruptions, and returning from dedicated mode. Verify that opening preset help leaves the active selection alone and that slider changes immediately update the checked preset.

## 0.1.0-alpha6 link sharing and copy icons

Chrome checked the URL payload with a local Web Share substitute, including quick sound changes and offline use. The clipboard substitute verified the player, preview and dialog actions, including an extended code. Reviewed 360 px player and dialog captures. Chrome compared visible buttons sharing a line in the player header, tray, timer, library and dialogs with a one-pixel rounding tolerance. Play and Stop are intentionally exempt. Verify native dialog stacking and widget widths on hardware. Node playback and sound tests passed.

Six JVM tests passed, including both empty-base and configured HTTPS payloads for the valid code vectors. Debug and unsigned release builds, permission checks and APK inspection passed. Lint found 0 errors, 20 warnings and 1 hint. Native icon rendering, TalkBack, real recipient apps and system share sheets still need device testing. No public address is configured.

## 0.1.0-alpha5 share modal

Chrome on loopback verified that the player and contextual actions open a dialog, both Copy actions return their complete values, the URL retains /player/ and discards query parameters, and Share code sends only the selected code. A copied quick sound link opened the matching silent import preview. Clipboard and share calls used test substitutes. Offline reload, keyboard, timer, QR, narrow layout and worklet checks passed.

Android debug and release builds, six JVM tests and permission checks passed. Packaged permissions remained unchanged. Lint reported 0 errors, 20 warnings and 1 hint. Native modal layout, clipboard confirmation, the system chooser, interruptions and rotation still need device tests. Android’s public base is empty, so its optional link row has not been exercised.

## 0.1.0-alpha4 sharing

Chrome checked the selected code, QR display, disclosure and focus return for presets, the live editor, quick sounds, saved entries offline and both import previews. Local substitutes for the clipboard and Web Share captured only the code. A failed share left the clipboard untouched. Sharing Pink during a different live edit preserved playback, the active recipe and the timer. Checked narrow layouts and enlarged text. Node sound and worklet checks passed.

Six JVM tests passed. Android debug and unsigned release assembly, permission guards and APK inspection passed. Lint reported 0 errors, 20 warnings and 1 hint. Still verify native sharing, QR scanning, TalkBack, large-text dialogs, dedicated mode, long-press without playback, rotation and returning from the share sheet during an interruption on devices. No real recipient was used.

## 0.1.0-alpha3 player and tray

Chrome checked one visible screen per destination, browser Back, timer continuity through customization, sound preview, QR, export and restore, and offline playback of a reassigned saved sound. The test changes all three buttons, follows a rename, checks deletion and browser erasure, then restores defaults. At 360 × 800 the standard player leaves at least 280 CSS pixels clear between timer and tray in all three explicit themes. At 320 px with 150% text the four screens passed the horizontal overflow check.

Six Android JVM tests passed. Debug and unsigned release builds, permission guards and APK permission inspection passed. Lint reported 0 errors, 20 warnings and 1 hint. No Android UI was run. Verify tray insets in portrait and landscape, large labels, TalkBack selection, quick assignments after restart and rename, Back from privacy, dedicated mode exit, interruption and route loss on hardware.

## 0.1.0-alpha2 interface checks

- Chrome on loopback with output muted passed the player flow. Verified closed secondary controls, silent code preview with optional exact data, a 15-minute timer, keyboard editing, Escape returning focus from the comparison dialog, nonzero spectrum, invalid input feedback, QR display, JSON round trip, saved sound management, offline reload and playback. The spectrum assertion waits for actual pixels instead of assuming a fixed audio startup time.
- Captured desktop and 360 px light, dark and black layouts. With all main sections open at 320 px and 150% text, the page had no horizontal overflow. This checks page width only. Screen-reader order, control clipping with other fonts and mobile browser background behavior still require manual checks.
- Node sound and worklet tests passed. Six Android JVM tests passed with none skipped. Offline debug and unsigned release assembly, permission guard tests and release manifest verification passed. The packaged APK listed only the four permissions above. Debug lint reported 0 errors, 20 warnings and 1 hint.
- No Android UI was run. On hardware, check Settings expansion, appearance and dialog contrast, navigation back to the player, large text, TalkBack focus after closing comparison help, rotation with individual controls expanded, Manage and export selection, and cancelling the exact-settings preview. Confirm active playback and timer behavior during these steps.

## Still needs devices

No ADB device or installed emulator image was available. Record OS/phone model and observed behavior with each check.

1. Install on a fresh API 26–27 phone and a current one in airplane mode. Start silent. Try each preset, headphones at low volume, live extreme EQ, stereo, layers, TalkBack, large text, dark dialogs, launcher masks, rotation and return from task switcher. Verify single-stream ownership. Compare speakers and adjust only with explicit volume controls.
2. Play via widget, dragged Deep Sleep shortcut, Quick Settings, Bluetooth headset and lock screen. Swipe away the task. Test wired unplug, Bluetooth loss, call, alarm, focus in both orders, 15-minute pause, explicit stop during interruption, expiration and clock changes. Confirm no unexpected resume after route loss, task recreation or reboot.
3. Scan printed and on-screen short, advanced and multipart QR on hardware. Deny camera and use paste. Round trip Android → browser → Android. Test canceled and malformed file imports, named conflict recovery, provider errors, media name removal, Recent Apps preview and platform restore under all privacy profiles. Confirm actual OEM backup and transfer behavior separately.
4. Run a 12-hour locked-screen trial on Samsung and an older handset. Record battery, power policy, route, gaps, AudioTrack underruns via debugger or adb shell dumpsys media.audio_flinger, and fade completion. Verify browser install, background suspension, update and offline reopening on mobile browsers. No overnight reliability claim.
