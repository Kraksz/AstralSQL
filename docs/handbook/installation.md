# Installation

## Browser playground

Download the browser ZIP from [Astral SQL 0.2.0](https://github.com/Kraksz/AstralSQL/releases/tag/v0.2.0).
Choose `astral-sql-playground-0.2.0.zip` from the assets. The source archives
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

Download [Astral-SQL-0.2.0-windows-x64-setup.exe](https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/Astral-SQL-0.2.0-windows-x64-setup.exe)
from the [0.2.0](https://github.com/Kraksz/AstralSQL/releases/tag/v0.2.0).
This unsigned build targets Windows 10 and 11 on x64 and requires WebView2.
[Check the SHA-256 hash](../../README.md#windows-desktop) before running setup.
Close a running copy before upgrading. Run the setup wizard, review the license
and choose an installation folder. To remove the app, use Windows **Installed apps**.
The [release checklist](../release-checklist.md) covers outstanding platform checks.

## Linux

Choose one option on Ubuntu 24.04 x64. Check your download against
[SHA256SUMS.txt](https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/SHA256SUMS.txt).

**Per-user setup.** Extract the [setup archive](https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/Astral-SQL-0.2.0-linux-x64-setup.tar.gz) and run `./setup` from the extracted directory.
Use your regular account. The wizard needs Python 3 with GTK 3 bindings.
Install any missing dependencies with `sudo apt install python3-gi gir1.2-gtk-3.0 libwebkit2gtk-4.1-0`.
Choose **Next**, review the destination and select **Apply**. The wizard can launch
Astral SQL when you close it. Use `./setup --yes` for terminal installation.

To upgrade, close Astral SQL and run setup from the new archive. To remove it,
run `~/.local/opt/astral-sql/setup --uninstall`. Setup keeps your databases and settings.

**System package.** Download the [amd64 .deb](https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/Astral-SQL-0.2.0-linux-amd64.deb) and run the following command in your downloads folder.

```sh
sudo apt install ./Astral-SQL-0.2.0-linux-amd64.deb
```

Use `sudo apt remove astral-sql` to uninstall this package.

**Source builds.** To build on Debian/Ubuntu,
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

Download the [universal package](https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/Astral-SQL-0.2.0-macos-universal.pkg) for Intel and Apple silicon Macs
running macOS 12 or later. Compare `shasum -a 256 Astral-SQL-0.2.0-macos-universal.pkg`
with the release checksums. Close any running copy, open the package and follow Installer.
Approve installation into **Applications** with an administrator account. To remove,
quit the app and move **Astral SQL** from Applications to the Trash.

The package lacks a Developer ID signature and notarization. macOS may block installation.
Keep system protections enabled. You can also build locally using Xcode command
line tools, Node.js 24 and Rust.

```sh
xcode-select --install
git clone https://github.com/Kraksz/AstralSQL.git
cd AstralSQL
npm ci
npm run desktop:build -- --bundles dmg
```

The local DMG is created under `target/release/bundle/dmg`.

## iPhone and iPad

The website and handbook work on phones. No native iOS app or App Store download
exists. macOS apps cannot be installed on iOS.
