# Commitments and limits

|Promise|Mechanism|Limit|
|---|---|---|
|Free, quiet utility|No ads, billing, account, prompts or engagement notifications. Playback owns the only notification.|Android may show foreground controls.|
|No ordinary Android networking|OfflineManifest transforms each release merged manifest. testPermissionGuard exercises three permission tags.|Android backup, browsers and selected destinations have separate capabilities.|
|Local sound|Engine and AudioWorklet synthesize PCM. No recording, downloaded clips or telemetry.|Hardware, audio focus, output routing, background suspension and battery policy can interrupt sound.|
|Portable settings|Sound and sound.mjs use the same vectors. Library validates before replacement.|Readable exports and codes can be copied. File and QR sizes are bounded.|
|User control|Policy, LibraryBackup and backup XML restrict automatic copies. Browser saves require action.|Previous copies, host requests, OS displays and profile access are outside these controls.|
