# Android App Links

The player works in a browser before verification. Android can route HTTPS links to the installed app once it verifies the site's association and the user allows supported links. A sound link opens a preview. Load stops playback and applies the recipe. Play is separate.

## Choose the public fingerprint

Use the SHA-256 certificate fingerprint for the build people install.

* For Google Play, open your app's [Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756) page. Copy SHA-256 under **App signing key certificate**. The upload certificate may differ.
* For direct APK distribution, reuse your release signing key. For a first release without a key, use Android Studio **Build → Generate Signed Bundle / APK → APK → Next → Create new**. Store the keystore outside this checkout, choose an alias, set a validity of at least 25 years and back up the key and passwords securely. Sign the release variant. See [Android signing](https://developer.android.com/studio/publish/app-signing).

To read an existing release certificate in PowerShell, substitute your keystore path and alias. Enter the password only at the prompt.

~~~powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -list -v -keystore "C:\path\release.jks" -alias "release"
~~~

## Configure Pages

1. In [repository variables](https://github.com/nickspeelman/NoiseGenerator/settings/variables/actions), choose **New repository variable**. Name it `ANDROID_SIGNING_SHA256`. Paste just the 32 colon-separated hexadecimal byte pairs. Never upload a keystore or password. Avoid authorizing a debug certificate on the public domain.
2. Once the updated workflow is on main, run **Actions → Deploy web player → Run workflow** on main. Changing a variable alone does not trigger a deployment. An empty variable skips association. An invalid value stops the workflow.
3. Check that [assetlinks.json](https://underscore.nickspeelman.com/.well-known/assetlinks.json) serves the expected package and fingerprint directly over HTTPS with status 200 and JSON content type. See [website association requirements](https://developer.android.com/training/app-links/configure-assetlinks).
4. Install the matching release. On Android 12 or newer, use the following commands, allowing a few minutes between verification and inspection.

~~~text
adb shell pm verify-app-links --re-verify com.nickspeelman.noisegenerator
adb shell pm get-app-links com.nickspeelman.noisegenerator
~~~

Look for `underscore.nickspeelman.com: verified`. Tap [a test sound](https://underscore.nickspeelman.com/#s=55G1_PWQW) from another app with the player closed and again while playing. Check Cancel, Load and Play separately. Check the browser fallback without the app installed. If the host changes, update the manifest, base_url, tests and site association together.
