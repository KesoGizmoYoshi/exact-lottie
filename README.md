# exact-lottie

Play [Lottie](https://airbnb.io/lottie/) animations in [Exact](https://github.com/expo/exact) 3 apps on iPhone, Mac, Android and the web.

## Install

Run this in your app's folder, the one with `app.json`:

```sh
bunx exact-lottie
```

The command copies the player into `modules/lottie`, because Exact does not load native modules from `node_modules` yet. It also:

- adds `local/lottie` to `packages` and `assets/lottie` to `assets` in `app.json`;
- pins Airbnb's Lottie for iPhone in `modules/Package.resolved`;
- adds an example animation if you have no `assets/lottie` folder.

Commit these files with your app.

## Use

Put your Lottie JSON files in `assets/lottie`, then show one in `app.contract`:

```contract
use lottie-view from "local/lottie"

component App:
  view:
    lottie-view source="assets/lottie/ball.json" paused=false loop=true speed=1 width=240 height=240
```

| Prop | Type | What it does |
|---|---|---|
| `source` | string | The file, as a path from the app's folder. |
| `paused` | boolean | Holds the animation where it is. After the end, playing again starts from the beginning. |
| `loop` | boolean | Starts over at the end. |
| `speed` | number | `1` is the file's own speed and `2` is twice as fast. `0` holds it still. |

| Event | When |
|---|---|
| `finished` | The animation reached its end with `loop=false`. |
| `failed` | The file is missing or cannot be read. The action receives a message. |

On the web, the animation follows the clock of `exact test web`, so `clock +1000` moves it exactly one second.

## Limits

- Tested on an iPhone SE, a Pixel 9a, a Mac and in Chrome. It should also work on iPad, but nobody has tried it there yet.
- Needs iOS 16 or macOS 14, or later.
- There is no player for Windows or Linux yet. Exact refuses to build an app for those while it shows a `lottie-view` there.
- Files are Lottie JSON. The player does not read `.lottie` archives, expressions or images kept in separate files.
- Android needs a Kotlin compiler older than 2.5. Exact itself does not compile with 2.5.0 yet. Tested with 2.4.21.

## Update

Run `bunx exact-lottie@latest` again. If you have changed the player's files, it names them and stops. `--force` replaces them.

## License

The player and the setup command are MIT. The package also includes Airbnb's libraries under their own licenses, which are beside them:

- [lottie-web](https://github.com/airbnb/lottie-web) 5.13.0 for the web, under MIT;
- a reduced [lottie-android](https://github.com/airbnb/lottie-android) 6.7.1 with the parts of Okio and AndroidX that it uses, under Apache 2.0;
- the Swift source of [lottie-ios](https://github.com/airbnb/lottie-ios) 4.6.1 for the Mac, under Apache 2.0.

The iPhone build downloads Airbnb's Lottie, also under Apache 2.0.
