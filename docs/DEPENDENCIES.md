# Dependencies and assets

Pages uses actions/checkout v4, configure-pages v5, upload-pages-artifact v5 and deploy-pages v5. The runner's Node.js generates the optional Android association file. The upload includes hidden files for .well-known, so keep private files out of web/.

Android uses the framework audio, camera and media APIs and [ZXing core 3.5.3](https://github.com/zxing/zxing/tree/zxing-3.5.3/core) for local QR encoding and decoding (Apache 2.0). The Android build also resolves Kotlin standard library 2.2.10 and JetBrains annotations 13.0 (Apache 2.0). Gradle wrapper and AGP use Apache 2.0. Test tooling includes JUnit 4.13.2 (EPL 1.0), JSON-java 20240303 (public domain release), and Playwright 1.56.1 (Apache 2.0). See the applicable upstream distributions for license details.

Web ships first-party JavaScript only. The QR encoder implements byte mode with fixed level L block layouts and mask 0. System serif and sans fonts require no redistributed binaries. The original vector mark and matching raster icons use the same proportions. No external audio, journal code, fonts or network assets ship. No license for this project's own code or marks has been assigned.
