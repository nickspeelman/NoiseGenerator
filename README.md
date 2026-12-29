# Underscore

A local noise player for Android and the browser. Underscore is a working display name. The folder, app ID, codes and saved data are independent of it. This is a development alpha.

Simple sound codes keep their original spelling. Extended codes start with 9 or, for sounds with per-layer effects, A. Both players still read the old longer codes starting with 8 and shorten them on re-sharing. Recipients using older players need an update for the new codes.

The bottom tray opens **Player**, **More sounds**, **Sound Lab** and **Settings**. The **…** menu beside the current name offers **Customize sound** for live editing and **Share** for the code, link and QR.

**Sound Lab** starts with one neutral white noise layer on each visit. Open the ⓘ beside the title for a starting example or beside a control to see how it affects the sound. The explanations work offline and leave the mix unchanged. **Preview sound** lets you hear edits as you make them. **Stop preview** returns to your previous mix or silence. The timer keeps counting down. **Save as new** stores a copy in More sounds. **Use sound** applies the draft and keeps the player’s prior playback state. **Start over** returns to white noise.

**Layer 1** opens first. Tap a layer heading to expand or collapse it. Adding a layer opens it and closes the previous automatically opened layer. Layers you open yourself stay open. Expand **Layer effects** to adjust graphic EQ, parametric EQ or slow pulse on that layer alone. Expand **Whole mix** below Add layer to apply those effects to the combined sound.

Leaving a changed draft asks whether to keep editing or discard it. In **Customize sound**, **Keep changes** keeps the edited mix on the player without overwriting your saved sound. **Discard changes** restores the mix from when you opened the editor or last saved. Save important drafts before closing the app or tab. Browsers can skip the exit warning, especially on mobile.

The player and library **…** menus offer **Make quick sound** when the exact recipe is absent from all three buttons. Pick a button to replace or choose **Cancel**. An unsaved mix needs a name before the assignment changes.

**Share** opens a modal. The connected-dots icon opens the system share sheet with the web player URL and sound code in its fragment. The overlapping-sheets icon copies the adjacent code or link. The web player also shows a copy icon beside the current code and in the import preview. Android shares https://underscore.nickspeelman.com/ with the recipe in #s=CODE. Single-sound QR uses the same link. Opening a link previews the recipe. Choose Load, then Play. Localhost links only work on the same device with the local server running. You can also share from a preset, saved entry, quick sound setting or import preview without loading it. The editor shares your live adjustments. On Android, long-press a quick button to share it directly. Privacy is inside Settings.

Choose **…** beside **Quick Sounds** above the three player buttons or **Settings → Quick sounds** to change any of the three player buttons to a preset or saved sound. Tapping a quick button starts playback. Changing an assignment leaves playback alone. Reset restores White, Pink and Brown. In **More sounds**, tap a saved or built-in sound name to choose it and return to Player. The timer stays in place. Use **…** for Edit or Share. Saved sounds also offer file export, rename, pin, duplicate and delete. For a group, check rows or use **Select all**, then open the header **…** menu for **Export backup file** or **Library QR code**. Open **…** beside **Saved sounds** for **Save current sound** or **Restore sounds from backup file**. The dialogs explain storage and backup options. Review a backup before adding its sounds.

## Playback presets on Android

In **Settings → Playback**, a checked circle marks the current preset. Presets replace one another. Tap the information icon to read about a choice without applying it. **Show individual controls** lets you adjust one setting. **Custom** means that no preset matches exactly. The closest preset is only a comparison. Privacy works the same way, independently.

| Preset | During temporary interruptions | Ramp in | Fade before timer ends |
| --- | --- | --- | --- |
| Everyday | Mix with other apps | 1 s | 10 s |
| Sleep | Pause and resume when audio focus returns | 5 s | 30 s |
| Focus | Lower this sound to 20% of its usual level | 1 s | 5 s |
| Dedicated noise machine | Mix with other apps | 2 s | 15 s |

Dedicated mode enlarges playback controls and hides the tray. All four pause on supported output disconnections and leave automatic launch playback off. No preset sets a timer. Android can interrupt playback. When requesting audio focus, permanent loss stops playback and clears the timer.

## Android

Open this folder in Android Studio. The app starts at [MainActivity](app/src/main/java/com/nickspeelman/noisegenerator/MainActivity.java) and delegates audio to [Playback](app/src/main/java/com/nickspeelman/noisegenerator/Playback.java). Minimum API 26, compile and target API 37. Use SDK Platform 37, build tools 36.0.0, Gradle wrapper 9.6.0, AGP 9.4.1 and a compatible JDK (tested with Android Studio JBR 25). Java 17 source and native Android views avoid an additional UI or playback runtime.

From the root in PowerShell with the Android SDK installed and a phone connected via ADB

    $env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
    $env:ANDROID_HOME = "$HOME\AppData\Local\Android\Sdk"
    $env:JAVA_TOOL_OPTIONS = '-Djava.net.preferIPv4Stack=true'
    .\gradlew.bat :app:installDebug
    & "$env:ANDROID_HOME\platform-tools\adb.exe" shell am start -n com.nickspeelman.noisegenerator/.MainActivity

Debug APK is app/build/outputs/apk/debug/app-debug.apk. Unpublished unsigned APK is app/build/outputs/apk/release/app-release-unsigned.apk. Release packaging consumes the verified merged manifest.

## Browser

Serve only [web](web/index.html) from a static server. From the root

    python -m http.server 8080 --bind 127.0.0.1 --directory web

Open [the local player](http://127.0.0.1:8080/) in a current browser. Use HTTPS or loopback with JavaScript MIME types for mjs. Open **More sounds → Enter a sound code**. Type 55g1pwqw (the field displays 55G1_PWQW automatically), preview, load, then Play. Change the balance to one step left to get 55G1_PWPX. Preview that code on Android. Open **Settings** and wait for the offline confirmation before disconnecting. See [Android link setup](docs/APP-LINKS.md) for domain verification. To rebrand, change app_name in values/app.xml, the browser title, and the web manifest labels.

## Verification

Run Node 24 first to generate interoperability measurements for the Android suite. On Unix use bash gradlew in place of the Windows launcher.

    node tests/sound.mjs
    node tests/playback.mjs
    .\gradlew.bat :app:testDebugUnitTest :app:lintDebug :app:testPermissionGuard :app:verifyReleaseNoInternetPermission :app:assembleDebug :app:assembleRelease

Chrome smoke tests use Playwright outside the site

    npm install --prefix "$env:TEMP/noise-tools" playwright@1.56.1
    $env:NODE_PATH = "$env:TEMP/noise-tools/node_modules"
    node tests/browser.cjs

Read [verification and hardware checks](docs/VERIFICATION.md), [sound format](docs/SOUND-CODES.md), [DSP](docs/DSP.md), [design](docs/DESIGN_PRINCIPLES.md), [style guide](docs/STYLE_GUIDE.md), [Aside review](docs/ASIDE-REVIEW.md), [privacy](docs/PRIVACY.md), [commitments](docs/COMMITMENTS.md), [security](docs/SECURITY.md), [versioning](docs/VERSIONING.md), [changes](docs/CHANGELOG.md) and [dependencies](docs/DEPENDENCIES.md).
