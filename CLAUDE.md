# exact-lottie

A Lottie player for Exact 3 apps on iPhone, Mac, Android and the web, published on npm. People run
`bunx exact-lottie` in their app's folder. README.md is for them; this file is for working on it.

## Layout

- `modules/lottie/`: the player, copied into people's apps.
  - `module.contract`: its props and events.
  - `apple/`: the player for iPhone and Mac. `ios/SDK` gets Airbnb's prebuilt Lottie, and `macos/SDK`
    holds their Swift source.
  - `android/Lottie.kt` and one JAR, made by `scripts/android-library.sh`.
  - `web/index.mjs` and Airbnb's lottie-web, light build.
- `modules/Package.resolved`: the pin for the iPhone library. The setup command merges it into the app's.
- `bin/exact-lottie.mjs`: the setup command. Only Node's own modules, and every check before the first write.
- `app.json`, `app.contract`, `assets/lottie/ball.json`: the test app. Of these, only `ball.json` is published.
- `files` in `package.json` decides what is published. Look with `bun pm pack --dry-run`.

## Rules the player follows

- All platforms behave the same. Change one, change all.
- Exact's clock moves the animation, never Lottie's own `play()`, so that tests can step it. Frames are
  asked for only while it moves.
- Play after the end starts again from the beginning. Other prop changes never restart it.

## Why it is built this way

- **Copied, not imported:** Exact 3 cannot load native modules from npm before its 1.0.
- **Android is one JAR, not a Gradle project:** Exact runs a module's Gradle offline, so that builds only
  where the downloads are already cached. The JAR's Okio and AndroidX are renamed, because Exact refuses an
  app in which two packages bring the same class, and its own maps and notifications bring AndroidX.
- **The Mac has the source:** Exact's Mac build refuses Airbnb's prebuilt framework over
  `@rpath/libswift_Concurrency.dylib` (`system_concurrency` in `apple/tool/src/build/native_views/frameworks.rs`
  covers only iOS). If Exact fixes that, use the prebuilt one there too. Airbnb's Git repository is over 600 MB.
- **`lottie_light.min.cjs`:** as `.js` it fails in an app whose `package.json` says `"type": "module"`.
- **Kotlin older than 2.5:** Exact's own `HoverLook.kt` does not compile with 2.5.0 (Exact at 1f37f6a47c).

## Tests

- `bun test tests/setup`: the setup command, on small apps in a temporary folder.
- `exact test`, and `exact test web tests/web` for the real player in a browser, to the millisecond.
- `scripts/test-mac.sh` after `exact build macos`: presses every button. It opens a window for about
  12 seconds, because macOS gives a hidden window no animation frames.
- `scripts/test-android.sh` after `exact build android`: the same on a connected phone.
- **Before a release, install it as a stranger would.** Pack it, run the command in a copy of Exact's
  `apps/hello`, and build with an empty `GRADLE_USER_HOME` and, for iPhone, an empty `CFFIXED_USER_HOME`.
  A build on this Mac alone hides missing downloads.
