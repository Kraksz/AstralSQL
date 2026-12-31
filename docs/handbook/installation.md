# Installation

## Browser playground

Download the browser ZIP from [Astral SQL 0.1.9 beta](https://github.com/Kraksz/AstralSQL/releases/tag/v0.1.9).
Choose `astral-sql-playground-0.1.9.zip` from the assets. The source archives
need a build. Extract the browser ZIP and run `node start.mjs` with Node.js 24
from the folder containing that file. Keep the terminal open and visit
[the local playground](http://127.0.0.1:1420/). Try [your first query](querying.md).

Press Ctrl+C in the terminal to stop the server. If port 1420 is busy,
check for another running instance of the playground or the development
server. Opening `index.html` directly can prevent the SQLite worker from loading.

The browser app stores local data under this site address in your browser
profile. Use a fresh profile if you use the same address for other projects.
Before switching profiles or clearing site data,
[save and verify a SQLite backup](querying.md#save-and-verify-a-browser-sqlite-backup).

## Windows

Download [Astral-SQL-0.1.9-windows-x64-setup.exe](https://github.com/Kraksz/AstralSQL/releases/download/v0.1.9/Astral-SQL-0.1.9-windows-x64-setup.exe)
from the [0.1.9 beta](https://github.com/Kraksz/AstralSQL/releases/tag/v0.1.9).
This unsigned build targets Windows 10 and 11 on x64 and requires WebView2.
[Check the SHA-256 hash](../../README.md#windows-desktop) before running setup.
The [release checklist](../release-checklist.md) covers outstanding platform checks.

## Linux

Prebuilt Linux packages are not released or verified. To build on Debian/Ubuntu,
install Node.js 24, Rust, and the system libraries:

```sh
sudo apt update
sudo apt install build-essential curl wget file libwebkit2gtk-4.1-dev libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev libsecret-1-dev libdbus-1-dev pkg-config
git clone https://github.com/Kraksz/AstralSQL.git
cd AstralSQL
npm ci
npm run desktop:build -- --bundles deb,appimage
```

Artifacts are created under `target/release/bundle`. A working Secret Service
provider is required for credential storage. See [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/#linux)
for other distributions. Test on each supported target distribution before release.

## macOS

No signed or notarized Mac download is available. On a Mac, install Xcode command
line tools, Node.js 24, and Rust, then:

```sh
xcode-select --install
git clone https://github.com/Kraksz/AstralSQL.git
cd AstralSQL
npm ci
npm run desktop:build -- --bundles dmg
```

The DMG is created under `target/release/bundle/dmg`. Local source builds still
need platform testing. Public distribution requires signing and notarization.

## iPhone and iPad

The website and handbook work on phones. No native iOS app or App Store download
exists. macOS apps cannot be installed on iOS.
