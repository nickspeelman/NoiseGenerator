# Underscore

A local noise player for Android and the browser. Underscore is a working display name. The folder, app ID, codes and saved data are independent of it. This is a development alpha.

The bottom tray opens **Player**, **More sounds**, **Saved sounds** and **Settings**. Tap **Customize sound** beside the current sound to edit or compare it. **Share** opens a modal. The connected-dots icon opens the system share sheet with the web player URL and sound code in its fragment. The overlapping-sheets icon copies the adjacent code or link. The web player also shows a copy icon beside the current code and in the import preview. Android shares the raw code until a public HTTPS address is configured. Localhost links only work on the same device with the local server running. You can also share from a preset, saved entry, quick sound setting or import preview without loading it. The editor shares your live adjustments. On Android, long-press a quick button to share it directly. Privacy is inside Settings.

Choose **Settings → Quick sounds** to change any of the three player buttons to a preset or saved sound. Tapping a quick button starts playback. Changing an assignment leaves playback alone. Reset restores White, Pink and Brown. On the web, file transfer is under **Saved sounds → Backup and restore**.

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

Open [the local player](http://127.0.0.1:8080/) in a current browser. Use HTTPS or loopback with JavaScript MIME types for mjs. Open **Share → Enter a sound code** on the player. Enter 55G1_PWQW, preview, load, then Play. Change the balance to one step left to get 55G1_PWPX. Preview that code on Android. Open **Settings** and wait for the offline confirmation before disconnecting. No production URL is configured. To rebrand, change app_name in values/app.xml, the browser title, and the web manifest labels.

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
